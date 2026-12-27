#!/bin/sh
# From the public repository: sh pages.sh NEW_DIRECTORY [OFFLINE_HTML [SOURCE_ZIP]]
set -eu
if [ "$#" -lt 1 ] || [ "$#" -gt 3 ]; then echo 'Usage: sh pages.sh NEW_DIRECTORY [OFFLINE_HTML [SOURCE_ZIP]]' >&2; exit 2; fi
out=$1
if [ -z "$out" ] || [ -e "$out" ] || [ -L "$out" ]; then
  echo "Choose a new output directory. Refusing to overwrite '$out'." >&2
  exit 1
fi
parent=$(dirname "$out")
mkdir -p "$parent"
stage=$(mktemp -d "$parent/.uholas-pages.XXXXXXXX")
trap 'rm -rf -- "$stage"' EXIT
mkdir "$stage/voice" "$stage/language"
cp web/style.css "$stage/"
for file in app.js examples.mjs worker.js kernel.mjs prosody.mjs speaker.mjs stops.mjs tiny-voca.mjs voice.gguf; do
  cp "web/voice/$file" "$stage/voice/"
done
for file in belg2p.mjs build-info.json resources.json phoneme-encoder.js capitals.json director.mjs frontend.mjs gender.bin melody.mjs normalize.mjs patch.json sounds.mjs stress.bin stress.json stress.mjs words.bin words.mjs; do
  cp "web/language/$file" "$stage/language/"
done
node --input-type=module -e "import {notices} from './scripts/voice/notices.mjs'; process.stdout.write(notices)" > "$stage/voice/NOTICE.txt"
cp LICENSE "$stage/LICENSE.txt"
links=''
if [ "$#" -ge 2 ]; then
  cp "$2" "$stage/uholas.html"
  links='<a href="../uholas.html" download>Спампаваць для працы без сеткі</a>'
fi
if [ "$#" -ge 3 ]; then
  cp "$3" "$stage/uholas-tts.zip"
  links="$links"' <a href="../uholas-tts.zip" download>Зыходны код і мадэль</a>'
fi
sed -e 's#<meta charset="utf-8">#<meta charset="utf-8"><base href="voice/">#' \
    -e 's#href="NOTICE.md"#href="NOTICE.txt"#' \
    -e "s#<!-- downloads -->#$links#" web/voice/index.html > "$stage/index.html"
chmod 755 "$stage"
mv -- "$stage" "$out"
trap - EXIT
