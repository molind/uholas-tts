# Уголас · Uholas

Copyright (c) 2026 Evgen Bodunov. The MIT licence in LICENSE applies to
this project's own contributions. Other components retain their own terms.
See also web/language/NOTICE.md and tests/voice/NOTICE.md in the source distribution.

## Voice

«Размоўны» (`uholas`) is a 192-channel Belarusian Tiny Voca model.
We retained the acoustic decoder and vocoder from our earlier `two-01`
model and trained the text, timing and pitch components using predictions
from two of our models. Of 42,469 synthetic plans, 42,049 were used for
training and 420 were reserved for evaluation. We then calibrated the
four-bit model for spoken prose while retaining question contours.

The earlier model combined the sound of our synthetic `n23-5` voice with
timing and melody learned from Ksenija Štalenkova's reading credited below.
That voice was trained from [SmallBE TTS](https://huggingface.co/archivartaunik/SmallBE_TTS)
weights on synthetic readings made with [OmniVoice-BE by archivartaunik](https://huggingface.co/archivartaunik/omnivoice-finetune-be-4000),
based on [OmniVoice](https://huggingface.co/k2-fsa/OmniVoice) with the
[Higgs Audio v2 tokenizer](https://huggingface.co/bosonai/higgs-audio-v2-tokenizer).

The second model supplied question contours, word accents and reading styles.
We trained it from random weights on 5,152 synthetic Belarusian utterances
using the Ginevra, Ananya, Imogen and Ximena presets in
[ZONOS3-Mini by Zyphra](https://huggingface.co/Zyphra/ZONOS3-Mini)
with the [ZAC-1 codec](https://huggingface.co/Zyphra/ZAC-1), both Apache-2.0.

We adapted the ZONOS3 teacher to Belarusian using recordings from
[Google FLEURS-R](https://huggingface.co/datasets/google/fleurs-r) ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)),
[Mozilla Common Voice](https://commonvoice.mozilla.org) ([CC0](https://creativecommons.org/publicdomain/zero/1.0/))
and Ксенія Шталенкова (Ksenija Štalenkova) reading her novel «Губернскі дэтэктыў»
on [her channel](https://www.youtube.com/@ksenyashtalenkova8734) in 2020
([CC BY](https://creativecommons.org/licenses/by/4.0/)). Chapters
[1](https://www.youtube.com/watch?v=kD9MKic_2SM), [2](https://www.youtube.com/watch?v=ZBjsxtg3S8c),
[3](https://www.youtube.com/watch?v=Z1I_UuEpGyQ), [4](https://www.youtube.com/watch?v=og-DNAZFNYQ),
[5](https://www.youtube.com/watch?v=l5xOV4B1woA), [6](https://www.youtube.com/watch?v=NIo8h42P5L8),
[7](https://www.youtube.com/watch?v=N78zLJt7_cw), [8](https://www.youtube.com/watch?v=2KvwUNS-nfs),
[9](https://www.youtube.com/watch?v=RU-4nx0bAKo), [10](https://www.youtube.com/watch?v=oG145CCIhS0),
[11](https://www.youtube.com/watch?v=I6RmJKxKh58), [12](https://www.youtube.com/watch?v=Km929yr9nYg).
We cleaned and segmented the recordings. The recordings, teacher models and codecs
are not part of this distribution. Training texts included Common Voice questions,
sentences from the UD and speech corpora credited below and original examples.

## Synthesis

The JavaScript synthesizers in web/voice and web/compact are adapted from
[Tiny Voca by Muhammed Nazeem](https://github.com/n4ze3m/tiny-voca/blob/f55334983d4fbce523bb51b0bc01e190f3453b40/js/tiny-voca.js)
(Apache-2.0, web/compact/LICENSE-TinyVoca). Changes include the Belarusian
vowel inventory, speed limits, pause control and a WebAssembly SIMD kernel.
We retain [SmallBE TTS by archivartaunik](https://huggingface.co/archivartaunik/SmallBE_TTS)
credits in web/compact/LICENSE-SmallBE for earlier compatibility work.

## Language data

The stress, name and gender resources include vocabulary, grammatical analyses,
statistics and training examples drawn from the following sources. We extracted
and normalised forms, added stress annotations, compacted the dictionaries and
trained small predictors.

- [GrammarDB](https://github.com/Belarus/GrammarDB), RELEASE-202601,
  and [UD Belarusian HSE](https://github.com/UniversalDependencies/UD_Belarusian-HSE)
  by Olga Lyashevskaya, Angelika Peljak-Łapińska, Daria Petrova and Yana Shishkina
  (CC BY-SA 4.0).
- Contributors to [Belarusian Wikipedia](https://be.wikipedia.org) and
  [Belarusian Wikipedia in Taraškievica](https://be-tarask.wikipedia.org),
  names from the dumps of 1 December 2026 (CC BY-SA 4.0).
- [roberta-small-belarusian by Koichi Yasuoka](https://huggingface.co/KoichiYasuoka/roberta-small-belarusian)
  (CC BY-SA 4.0) served as a teacher for contextual stress.
- [be-bel-audio-corpus by fosters](https://huggingface.co/datasets/fosters/be-bel-audio-corpus)
  (Apache-2.0), text and stress statistics.

Adapted CC BY-SA material in the dictionaries and language data remains under
[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
The BelG2P and BelVoice components are covered by LGPL-3.0 as detailed in
[the language notices](../language/NOTICE.md).
