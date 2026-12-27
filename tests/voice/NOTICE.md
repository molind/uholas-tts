# Test data

- `takes.jsonl` and `stress.jsonl` include text from
  [UD Belarusian HSE](https://github.com/UniversalDependencies/UD_Belarusian-HSE)
  by Olga Lyashevskaya, Angelika Peljak-Łapińska, Daria Petrova and Yana Shishkina
  (CC BY-SA 4.0) and from the [be-bel-audio-corpus by fosters](https://huggingface.co/datasets/fosters/be-bel-audio-corpus)
  (Apache-2.0). We selected sentences and added stress marks, phonetic labels
  or model predictions. The files also contain original examples.
- `words.json` and `genders.json` contain entries from
  [GrammarDB](https://github.com/Belarus/GrammarDB) RELEASE-202601 and names
  contributed to the [Belarusian](https://be.wikipedia.org) and
  [Taraškievica](https://be-tarask.wikipedia.org) Wikipedias (CC BY-SA 4.0),
  with predictions for comparison.
- `normalize-*.tsv`, `read.txt` and `sentences.mjs` were written for this project.

Adaptations of CC BY-SA data are distributed under
[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
See also [the component credits](../../web/voice/NOTICE.md).
