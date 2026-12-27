#!/bin/sh
# kernel.c -> the binary inside web/voice/kernel.mjs. Needs clang and wasm-ld (Homebrew has it with emscripten).
set -eu
cd "$(dirname "$0")"
ld=${WASM_LD:-$(command -v wasm-ld || echo /opt/homebrew/opt/emscripten/libexec/llvm/bin/wasm-ld)}
trap 'rm -f kernel.o kernel.wasm' EXIT
clang --target=wasm32 -msimd128 -ffp-contract=off -O3 -nostdlib -c kernel.c -o kernel.o
"$ld" --threads=1 --no-entry --strip-debug -z stack-size=4096 --export=__heap_base kernel.o -o kernel.wasm
node --v8-pool-size=1 --input-type=module <<'JS'
import { readFileSync, writeFileSync } from 'node:fs';
const wasm = readFileSync('kernel.wasm'), js = readFileSync('../../web/voice/kernel.mjs', 'utf8');
if (!js.startsWith("const binary = ") || !WebAssembly.validate(wasm)) throw new Error('invalid kernel');
writeFileSync('../../web/voice/kernel.mjs', js.replace(/^const binary = .*;$/m, `const binary = '${wasm.toString('base64')}';`));
console.log(wasm.length, 'bytes');
JS
