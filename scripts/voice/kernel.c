#include <wasm_simd128.h>
typedef float vec __attribute__((vector_size(16)));
typedef double pair __attribute__((vector_size(16)));

// Single precision throughout: beside the double sums of the JavaScript the
// pitch moves by 0.0004 cents at most.
//
// Two input rows by four output vectors. Eight accumulators, two splats,
// four weights and one product fit in sixteen vector registers.
// Sum of best-of-seven times (ms) for QKV, out, expand, project and both
// attention products on the M4, with 192 channels and four 48-wide heads:
//    frames    300    700    1196    1500
//      2x16    6.1   17.4    41.9    55.7
//      3x12    6.3   17.8    41.9    58.5
//      4x8     6.7   19.2    44.9    63.3
enum { R = 2 };

// One panel per output tile: biases, then the weights for each input.
__attribute__((export_name("multiply")))
void multiply(float *y, const float *x, const float *panel, int count,
              int outputs, int inputs, int step, int stride) {
    enum { C = 16 };
    for (int t = 0; t < count; t += R, y += R * stride, x += R * step) {
        const float *w = panel;
        for (int o = 0; o < outputs; o += C) {
            vec sum[R][4];
            for (int r = 0; r < R; r++)
                for (int j = 0; j < 4; j++) sum[r][j] = (vec)wasm_v128_load(w + j * 4);
            w += C;
            for (int i = 0; i < inputs; i++, w += C) {
                #pragma clang loop unroll(full)
                for (int r = 0; r < R; r++) {
                    vec a = (vec)wasm_v128_load32_splat(x + r * step + i);
                    for (int j = 0; j < 4; j++) sum[r][j] += a * (vec)wasm_v128_load(w + j * 4);
                }
            }
            for (int r = 0; r < R; r++)
                for (int j = 0; j < 4; j++) wasm_v128_store(y + r * stride + o + 4 * j, (v128_t)sum[r][j]);
        }
    }
}

// Twiddles in stage order, real and imaginary parts contiguous within a stage.
__attribute__((export_name("fft")))
void fft(double *re, double *im, int size, const double *table) {
    for (int i = 1, j = 0; i < size; i++) {
        int bit = size >> 1;
        for (; j & bit; bit >>= 1) j ^= bit;
        j ^= bit;
        if (i < j) {
            double a = re[i], b = im[i];
            re[i] = re[j]; im[i] = im[j]; re[j] = a; im[j] = b;
        }
    }
    for (int i = 0; i < size; i += 2) {
        double a = re[i], b = im[i];
        re[i] = a + re[i+1]; re[i+1] = a - re[i+1];
        im[i] = b + im[i+1]; im[i+1] = b - im[i+1];
    }
    for (int half = 2; half < size; half *= 2) {
        for (int base = 0; base < size; base += 2 * half) {
            for (int k = 0; k < half; k += 2) {
                int a = base + k, b = a + half;
                pair cos = (pair)wasm_v128_load(table + k), sin = (pair)wasm_v128_load(table + half + k);
                pair u = (pair)wasm_v128_load(re + b), v = (pair)wasm_v128_load(im + b);
                pair x = u * cos - v * sin, y = u * sin + v * cos;
                pair s = (pair)wasm_v128_load(re + a), t = (pair)wasm_v128_load(im + a);
                wasm_v128_store(re + a, (v128_t)(s + x)); wasm_v128_store(im + a, (v128_t)(t + y));
                wasm_v128_store(re + b, (v128_t)(s - x)); wasm_v128_store(im + b, (v128_t)(t - y));
            }
        }
        table += 2 * half;
    }
}

// Split x = k log(2) + r with |r| <= log(2)/2. exp(r) via Taylor,
// 2^k from the exponent bits. Softmax only needs nonpositive arguments.
static inline vec exponential(vec x) {
    x = (vec)wasm_f32x4_pmax((v128_t)x, wasm_f32x4_splat(-88));
    vec k = (vec)wasm_f32x4_nearest((v128_t)(x * 1.44269504f));
    vec r = (x - k * 0.693359375f) + k * 0.00021219444f;
    vec p = (r * (1.f/720) + 1.f/120) * r + 1.f/24;
    p = (p * r + 1.f/6) * r + 0.5f;
    p = (p * r + 1.f) * r + 1.f;
    return p * (vec)wasm_i32x4_shl(wasm_i32x4_trunc_sat_f32x4(k + 127.f), 23);
}

static inline vec maximum(float *scores, int size, int stride) {
    // Padding must not win the max. At the lower clamps the reconstructed
    // exponent field is zero, so these lanes also contribute zero to the sum.
    for (int i = size; i < stride; i++) scores[i] = -__builtin_inff();
    v128_t m = wasm_f32x4_splat(scores[0]);
    for (int i = 0; i < stride; i += 4) m = wasm_f32x4_pmax(m, wasm_v128_load(scores + i));
    m = wasm_f32x4_pmax(m, wasm_i32x4_shuffle(m, m, 2, 3, 0, 1));
    m = wasm_f32x4_pmax(m, wasm_i32x4_shuffle(m, m, 1, 0, 3, 2));
    return (vec)m;
}

__attribute__((export_name("softmax")))
void softmax(float *scores, int count, int size, int stride, float scale) {
    for (int t = 0; t < count; t++, scores += stride) {
        vec m = maximum(scores, size, stride);
        vec total = {0};
        for (int i = 0; i < stride; i += 4) {
            vec e = exponential(((vec)wasm_v128_load(scores + i) - m) * scale);
            wasm_v128_store(scores + i, (v128_t)e);
            total += e;
        }
        total += (vec)wasm_i32x4_shuffle(total, total, 2, 3, 0, 1);
        total += (vec)wasm_i32x4_shuffle(total, total, 1, 0, 3, 2);
        vec inv = 1.f / total;
        for (int i = 0; i < stride; i += 4)
            wasm_v128_store(scores + i, (v128_t)((vec)wasm_v128_load(scores + i) * inv));
    }
}

// Use the same bias-first format as the projections, four channels per panel.
__attribute__((export_name("depthwise")))
void depthwise(float *y, const float *x, const float *panel, int count, int channels, int taps) {
    for (int t = 0; t < count; t++, y += channels) {
        int start = t - taps / 2;
        int first = start < 0 ? -start : 0, end = start + taps > count ? count - start : taps;
        for (int c = 0; c < channels; c += 4) {
            const float *w = panel + c * (taps + 1);
            vec a = (vec)wasm_v128_load(w);
            for (int k = first; k < end; k++)
                a += (vec)wasm_v128_load(x + (start + k) * channels + c) * (vec)wasm_v128_load(w + 4 * (k + 1));
            wasm_v128_store(y + c, (v128_t)a);
        }
    }
}
