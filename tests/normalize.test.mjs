// web/language/normalize.mjs: written → read, voice/normalize-*.tsv, with the network of genders and without it; then the whole treebank
// if it is on this disk: no digit, no Latin letter left.
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import assert from 'node:assert/strict'
import { loadGender } from '../web/language/words.mjs'
import { normalize } from '../web/language/normalize.mjs'

const file = path => new URL(path, import.meta.url)
const read = path => readFileSync(file(path), 'utf8')
let failures = 0, total = 0, changed = 0
const cases = new Map()
const gender = loadGender(readFileSync(file('../web/language/gender.bin')))
function both(input, expected) {
  check(input, expected)
  check(input, expected, {gender})
}

function check(input, expected, options) {
  const actual = normalize(input, options)
  const bad = /[^абвгдеёжзійклмнопрстуўфхцчшыьэюяґ\u0301ʼ'’‘“”„«»"(),.?!:;—… -]|(?<![\p{L}\u0301])-|-(?!\p{L})/iu
  if (bad.test(actual) || /[\p{Script=Latin}\p{N}]/u.test(actual) ||
      (actual.match(/\u0301/g) || []).length < (input.match(/\u0301/g) || []).length ||
      (expected !== undefined && actual !== expected)) {
    if (++failures <= 30) console.error({input, expected, actual, network: !!options})
  }
  return input !== actual
}

for (const [path,min] of [['voice/normalize-1.tsv',511], ['voice/normalize-2.tsv',99], ['voice/normalize-3.tsv',58], ['voice/normalize-4.tsv',88]]) {
  const seen = new Set()
  for (const line of read(path).split(/\r?\n/)) {
    if (!line || line.startsWith('# ')) continue
    const fields = line.split('\t')
    assert.equal(fields.length, 2, line)
    const [input, expected] = fields
    assert(!seen.has(input), input)
    seen.add(input)
    if (cases.has(input)) assert.equal(cases.get(input), expected, input)
    cases.set(input, expected)
    both(input, expected)
  }
  assert(seen.size >= min, path)
  console.log(path, seen.size, 'cases')
}
assert(cases.size >= 737)
assert(readFileSync(file('../web/language/normalize.mjs')).length < 52000)
console.log(cases.size, 'unique cases tested with and without gender')
check('1 жолуд', 'адзін жолуд', {gender: () => 'm'})
check('1 таксі', 'адно таксі', {gender: w => w === 'таксі' ? 'n' : undefined})
check('2 гусі', 'дзве гусі', {gender: () => 'f'})
check('1 кніга', 'адна кніга', {gender: () => { throw Error() }})
const fallback = {gender: () => undefined}
for (const w of 'крэсла слова месца права мяса дрэва вока неба свята лета войска возера цела масла золата вядро акно'.split(' '))
  check('1 '+w, 'адно '+w, fallback)
for (const w of 'крэслы словы месцы правы дрэвы вочы нябёсы святы леты войскі азёры целы вёдры вокны'.split(' '))
  check('2 '+w, 'два '+w, fallback)
check('1 кніга', 'адна кніга', {get gender() { throw Error() }})
check('1 таксі, 1 возера', 'адно таксі, адно возера', {gender: w => w === 'таксі' ? 'n' : undefined})
both('$5–7', 'пяць-сем долараў')
both('5 -7 км', 'пяць-сем кіламетраў')
both('20 руб. 30 кап.', 'дваццаць рублёў трыццаць капеек')
both('Выстава адбудзецца 22–23 сакавіка.', 'Выстава адбудзецца дваццаць другога — дваццаць трэцяга сакавіка.')
both('30-кватэрны дом', 'трыццацікватэрны дом')
both('100–150 гадоў', 'сто — сто пяцьдзясят гадоў')
both('Каля 1/2–2/3 насельніцтва.', 'Каля адной другой — дзвюх трэціх насельніцтва.')
both('«Хто?» 3 чалавекі.', '«Хто?» Тры чалавекі.')
both('Дзе? 2 у Мінску.', 'Дзе? Два ў Мінску.')
both('Праз 1–2 месяцы', 'Праз адзін-два месяцы')
both('2–3 новыя аўтобусы.', 'Два-тры новыя аўтобусы.')
both('Sheep, check, phone, book, beach, may, sunny, home', 'шып, чэк, фон, бук, біч, мэй, сунні, хом')
both('www.example.by/a/24?x=3#test', 'ігзампл кропка бай')
both('3-пакаёвы дом', 'трохпакаёвы дом')
both('з 21 кропкі', 'з дваццаці адной кропкі')
both('кахае i любiць', 'кахае і любіць')
both('Шукаем 2 сабак.', 'Шукаем двух сабак.')
both('Запрасілі 4 студэнтаў і 2 студэнтак.', 'Запрасілі чатырох студэнтаў і дзвюх студэнтак.')
both('Убачыў 2 дзяцей.', 'Убачыў двух дзяцей.')
both('Убачыў 2 машыны.', 'Убачыў дзве машыны.')
both('з 1 да 3 хвілін', 'з адной да трох хвілін')
both('1–2 крэслы', 'адно-два крэслы')
both('1–2 пытанні', 'адно-два пытанні')
both('Пачатак а 21.', 'Пачатак а дваццаць першай.')
both('Перамаглі 11:10, 12:10.', 'Перамаглі адзінаццаць: дзесяць, дванаццаць: дзесяць.')
both('у межах 4 дзён', 'у межах чатырох дзён')
both('на 1/3', 'на адну трэцюю')
both('да 2,3%', 'да дзвюх цэлых і трох дзясятых працэнта')
both('каля 5 ст. л. вады', 'каля пяці сталовых лыжак вады')
both('у ч. 2 арт. 3', 'у частцы два артыкула тры')
both('4 і 5 мая 1945 году', 'чацвёртага і пятага ма́я тысяча дзевяцьсот сорак пятага году')
both('Me, Mother, We Are The Heroes, news', 'мі, мазэр, уі ар зэ хіраўз, ньюз')
both('The FIPRESCI Prize', 'зэ фіпрэсі прайз')
both('UGC 3662', 'юджысі́ тры тысячы шэсцьсот шэсцьдзясят два')
both('Сац.пед зазначыла.', 'Сацыяльны педагог зазначыла.')

both('Убачыў 2 птушак.', 'Убачыў дзвюх птушак.')
both('Запрасілі 2 настаўніц.', 'Запрасілі дзвюх настаўніц.')
both('1 рэч', 'адна рэч')
both('з 2 крэсламі', 'з двума крэсламі')
both('з 2 сяброўкамі', 'з дзвюма сяброўкамі')
both('з 1 да 2 хв', 'з адной да дзвюх хвілін')
both('1–2 ложкі', 'адзін-два ложкі')
both('Пачатак сустрэчы а 18.', 'Пачатак сустрэчы а васямнаццатай.')
both('Не 1, а 2.', 'Не адзін, а два.')
both('З 1 па 3 мая', 'З першага па трэцяе ма́я')
both('Дадайце 2 ст. л. мукі і 1 ч. л. солі.', 'Дадайце дзве сталовыя лыжкі мукі і адну чайную лыжку солі.')
both('1/4 ч. л. солі', 'адна чацвёртая чайнай лыжкі солі')
both('у 1/2 фіналу', 'у паўфінал')
both('У артыкуле 2 Закона', 'У артыкуле два Закона')
both('св. Сафія, св. Язэпа', 'святая Сафія, святога Язэпа')
both('Вынікі вядомыя з 12:45.', 'Вынікі вядомыя з дванаццаці гадзін сарака пяці хвілін.')

both('ад 2 да 5 базавых велічынь', 'ад дзвюх да пяці базавых велічынь')
both('Панядзелак 23.09.2019.', 'Панядзелак дваццаць трэцяе верасня дзве тысячы дзевятнаццатага года.')
both('https://goo.gl/link', 'спасылка')
both('Banská Štiavnica', 'банска шцьяўніца')
both('Гурт LEIBONIK', 'Гурт лейбонік')
both('Amnesty International', 'э́мнэсці інтэрнэ́шнл')

const calls = []
const trace = {gender(w, plural) {
  calls.push([w, plural])
  return gender(w, plural)
}}
for (const input of ['1 і 2', '2*2=4', '2 плюс 2', '1 ці 2', '2 памножыць на 2', '2 мінус 1', '1 машыну', 'да 1 кнігі',
                     'з 1 шафай', '1 акно', '2,5 дома', '12 дамоў', '2 2', '№ 2 каля дома'])
  normalize(input,trace)
assert.deepEqual(calls, [])
check('1–2 вокны', 'адно-два вокны', trace)
assert.deepEqual(calls, [['вокны',true],['акно',false]])
calls.length = 0
check('1–2 дамы', 'адзін-два дамы', trace)
assert.deepEqual(calls, [['дамы',true]])
calls.length = 0
check('з 1 да 2 гадзін', 'з адной да дзвюх гадзін', trace)
assert(calls.length && calls.every(([w,p]) => w == 'гадзін' && p === true))

for (const [input,expected] of [
  ['9'.repeat(4000), 'дзевяць '.repeat(4000).trim()],
  ['1 '.repeat(2000), 'адзін '.repeat(2000).trim()],
  ['а'.repeat(4000), 'а'.repeat(4000)]
]) {
  for (const options of [undefined, {gender}]) {
    const start = performance.now()
    const result = normalize(input,options)
    const ms = performance.now()-start
    assert.equal(result,expected)
    console.log(input[0], options ? 'with gender' : 'without gender', ms.toFixed(2), 'ms')
    assert(ms < 50)
  }
}
for (const s of ['', '\u0000\ud800', '٣٤۵ １２ ḅ', '9'.repeat(10000), '1/'.repeat(200), 'а́'.repeat(5000)]) check(s)

const dir = '../training/context-stress/vendor/UD_Belarusian-HSE/'
const files = existsSync(file(dir)) ? readdirSync(file(dir)).filter(x => x.endsWith('.conllu')) : []
if (!files.length) console.log('skip the treebank: it is not here')
for (const name of files) {
  const start = total
  for (const line of read(dir+name).split('\n')) {
    if (!line.startsWith('# text = ')) continue
    total++
    if (check(line.slice(9))) changed++
  }
  assert(total > start, name)
}
console.log(changed, 'of', total, 'treebank texts changed')
assert.equal(failures, 0)
