# Belarusian language components

## BelG2P and BelVoice · LGPL-3.0

This release uses the [BelG2P source at revision 7f339b2](https://github.com/Belarus/BelG2P/tree/7f339b22b9e1c566341d02c9146bc4f6ee399f6a)
and [BelVoice](https://github.com/Belarus/BelVoice) through the
[frontend packaged by archivartaunik](https://huggingface.co/archivartaunik/SmallBE_TTS_Advanced/tree/e65b048169db863f6814c28b06cbff73b7a9f3d8).
See the [component licence notes](https://huggingface.co/archivartaunik/SmallBE_TTS_Advanced/blob/e65b048169db863f6814c28b06cbff73b7a9f3d8/README.md)
and the accompanying LICENSE-BelG2P.md, LICENSE-BelVoice.md, COPYING.GPLv3 and
Apache-2.0 LICENSE in web/language.

- The TeaVM 0.16.0 build of BelG2P (`belg2p.mjs`), its `resources.json` and
  `build-info.json` are unchanged from the upstream g2p directory.
  The manifest records the Java source revision, adapter changes and checksums.
  The upstream package includes the compiled JavaScript. The Java source
  and build scripts for the adapter changes are missing from that package.
- The phoneme encoder (`phoneme-encoder.js`) and the navigation test helpers
  `number-words.js` and `normalization.json` are also unchanged from that package.
- The BelVoice list of common stresses in [stresses-stat.json](https://huggingface.co/archivartaunik/SmallBE_TTS_Advanced/blob/e65b048169db863f6814c28b06cbff73b7a9f3d8/data/stresses-stat.json)
  is encoded as 679 words in the `stat` field of stress.json and their syllable
  numbers in stress.bin. This component retains its LGPL-3.0 terms.
- We supply our own host integration in sounds.mjs, with patch.json in place
  of the full grammar. The Advanced model weights, StressML and grammar.json.gz
  are excluded. [Voice and language data credits](../voice/NOTICE.md).

## Replacing the library

The web application loads `web/language/belg2p.mjs` as a separate ES module.
Replace that file with a compatible module exporting `phonemizeIPA(text)`.
The initialisation of the phonetic resources and grammar is in sounds.mjs.
The source archive accompanying the HTML contains the application modules,
model data, notices and bundler. Run `bun scripts/voice/page.mjs` from its root
to rebuild the offline HTML with a replacement library.
