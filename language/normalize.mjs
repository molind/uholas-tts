// Nominative (default), genitive, instrumental, dative, locative, accusative.
const words = s => s.split(' ')
const small = words('нуль адзін два тры чатыры пяць шэсць сем восем дзевяць дзесяць адзінаццаць дванаццаць трынаццаць чатырнаццаць пятнаццаць шаснаццаць сямнаццаць васямнаццаць дзевятнаццаць дваццаць трыццаць сорак пяцьдзясят шэсцьдзясят семдзесят восемдзесят дзевяноста сто дзвесце трыста чатырыста пяцьсот шэсцьсот семсот восемсот дзевяцьсот')
const forms = {
  g: words('нуля аднаго двух трох чатырох пяці шасці сямі васьмі дзевяці адной дзвюх'),
  i: words('нулём адным двума трыма чатырма пяццю шасцю сямю васьмю дзевяццю адной дзвюма'),
  d: words('нулю аднаму двум тром чатыром пяці шасці сямі васьмі дзевяці адной дзвюм')
}
const index = n => n < 20 ? n : n < 100 ? 18 + n/10 : 27 + n/100
// Index of the noun or adjective form after one, two to four, or the rest.
const count = n => n%100 >= 11 && n%100 <= 14 ? 2 : n%10 == 1 ? 0 : n%10 >= 2 && n%10 <= 4 ? 1 : 2

function part(n, gender, c) {
  const w = small[index(n)]
  if (!c || c == 'a') {
    if (n == 1) return gender == 'f' ? c ? 'адну' : 'адна' : gender == 'n' ? 'адно' : w
    return n == 2 && gender == 'f' ? 'дзве' : w
  }
  const f = forms[c] || forms.g
  if (n < 10) {
    if (gender == 'f' && (n == 1 || n == 2)) return f[9+n]
    if (c == 'l' && n < 2) return n ? 'адным' : 'нулі'
    return f[n]
  }
  if (n < 40) return w.slice(0,-2) + (c == 'i' ? 'ццю' : 'ці')
  if (n == 40) return 'сарака'
  if (n < 90) return f[n/10] + (c == 'i' ? 'дзесяццю' : 'дзесяці')
  if (n < 200) return n == 90 ? w : 'ста'
  return f[n/100] + {g:'сот', i:'стамі', d:'стам', l:'стах'}[c]
}

const scales = ['', 'тысяч', 'мільён', 'мільярд']
const feminine = /^(тысяч|гадзін|хвілін|секунд|капеек)$/
function noun(root, n, c) {
  const k = count(n), many = k != 0
  if (/[²³]$/.test(root)) {
    const adjective = root.endsWith('²') ? 'квадратн' : 'кубічн'
    const end = many ? ({i:'ымі', d:'ым', l:'ых', g:'ых'})[c] || (k == 1 ? 'ыя' : 'ых')
                     : ({i:'ым', d:'аму', l:'ым', g:'ага'})[c] || 'ы'
    return adjective+end+' '+noun(root.slice(0,-1),n,c)
  }
  if (root == 'еўра') return root
  if (root == 'руб') {
    if (many) return ({i:'рублямі', d:'рублям', l:'рублях'})[c] || (c == 'g' || k == 2 ? 'рублёў' : 'рублі')
    return ({g:'рубля', i:'рублём', d:'рублю', l:'рублі'})[c] || 'рубель'
  }
  const f = feminine.test(root), penny = root == 'капеек'
  const stem = penny ? 'капейк' : root
  if (many) {
    const suffix = {i:'амі', d:'ам', l:'ах'}[c]
    if (suffix) return stem + suffix
    if (c == 'g' || k == 2) return root + (f ? '' : 'аў')
    return stem + (penny ? 'і' : 'ы')
  }
  if (f) {
    if (c == 'l' || c == 'd') return penny ? 'капейцы' : root == 'тысяч' ? 'тысячы' : stem.replace(/д$/, 'дз') + 'е'
    return stem + ({g:penny ? 'і' : 'ы', i:'ай', a:'у'}[c] || 'а')
  }
  if (c == 'l') return /р$/.test(root) ? root+'ы' : root.replace(/т$/, 'ц').replace(/д$/, 'дз')+'е'
  return root + ({g:'а', i:'ам', d:'у'}[c] || '')
}

// Triples are exact through 999 999 999 999. Read longer identifiers digit by digit.
const digits = s => s.replace(/\d/g, d => small[d]+' ').trim()
function number(n, gender, c) {
  if (n >= 1e12 || !Number.isFinite(+n)) return digits(String(n))
  if (!+n) return part(0, gender, c)
  const out = []
  for (let j = 3; j >= 0; j--) {
    const v = Math.floor(n / 1000**j) % 1000
    if (!v) continue
    const r = v%100
    if (v >= 100) out.push(part(v-r, '', c))
    if (r >= 20) out.push(part(r-r%10, '', c))
    const last = r < 20 ? r : r%10
    if (last) out.push(part(last, j == 1 ? 'f' : j ? 'm' : gender, c))
    if (j) out.push(noun(scales[j], v, c))
  }
  return out.join(' ')
}

const stems = words('нуляв перш друг трэц чацвёрт пят шост сём восьм дзявят дзясят адзінаццат дванаццат трынаццат чатырнаццат пятнаццат шаснаццат сямнаццат васямнаццат дзевятнаццат дваццат трыццат саракав пяцідзясят шасцідзясят сямідзясят васьмідзясят дзевяност сот')
function ordinal(n, end) {
  if (!(n >= 0 && n < 1e12)) return number(n)
  n = +n
  const r = n%100
  const last = !r ? n%1000 : r < 20 || !(r%10) ? r : r%10
  let stem = stems[index(last)], prefix = n-last
  if (last >= 200) stem = forms.g[last/100]+'сот'
  if (!last && n) {
    const j = n%1e6 ? 1 : n%1e9 ? 2 : 3
    const k = n / 1000**j
    stem = (k == 1 ? '' : number(k,'','g').replaceAll(' ','')) + scales[j] + 'н'
    prefix = 0
  }
  if (last == 3) end = ({ы:'і', ая:'яя', ую:'юю', ае:'яе', ага:'яга', ым:'ім', аму:'яму', ыя:'ія', ых:'іх', ай:'яй', ымі:'імі'})[end] || end
  if (last == 2) end = end.replace(/^ы/,'і')
  if (!n || [2,40].includes(last)) end = end.replace(/^а(?=[егйм])/,'о')
  return (prefix ? number(prefix).replace(/^адна /,'')+' ' : '') + stem + end
}

function before(s, i) {
  return s.slice(Math.max(0,i-32),i).replace(/(?:мінус|[+−]) *$/,'').replaceAll('\u0301','').toLowerCase()
    .match(/(?<!\p{L})(?:[уў] памеры|на (?:вышыні|адлеглась?ці)|[а-яёіў]+)(?=\s*$)/u)?.[0] || ''
}
function grammaticalCase(pre, w, n) {
  if (/^(да|ад|каля|без|для|пасля|пасьля|звыш|больш|менш|дасягнуў|сярод|працягу|цягам|межах|[уў] памеры|на вышыні|на адлеглась?ці|паводле|замест|кругом)$/.test(pre)) return 'g'
  if (/^(з|са|зь)$/.test(pre)) return /(?:мі|ам|ем|ой|ай|ю)$/.test(w) ? 'i' : 'g'
  if (/^(між|паміж|перад|над|пад)$/.test(pre)) return 'i'
  if (/^(к|даводзіцца|дзякуючы|насустрач)$/.test(pre) || (count(n) && w != 'разам' && /[ая]м$/.test(w))) return 'd'
  if (pre == 'пры') return 'l'
  if (count(n) == 0 && /^(у|ў|на|аб|па)$/.test(pre) && /(?:дзе|не|цы|зе|ку|ме|ле|це|ры|се)$/.test(w)) return 'l'
  if (/^(у|ў|на|аб|па)$/.test(pre) && /[ая]х$/.test(w)) return 'l'
  if (/^(праз|у|ў|на|за|па)$/.test(pre) || /[ую]$/.test(w)) return 'a'
}
// Plural classification separates feminine from the other two genders only.
const singular = {
  крэслы:'крэсла', словы:'слова', месцы:'месца', правы:'права', мясы:'мяса', дрэвы:'дрэва',
  вочы:'вока', нябёсы:'неба', святы:'свята', сьвяты:'сьвята', леты:'лета', войскі:'войска', азёры:'возера',
  целы:'цела', маслы:'масла', золаты:'золата', вёдры:'вядро', вокны:'акно', яйкі:'яйка',
  моры:'мора', палі:'поле', сёлы:'сяло', колы:'кола', аблокі:'воблака'
}
const neuter = new Set([...Object.values(singular),...Object.keys(singular)])
const skip = new Set([...small, ...Object.values(forms).flat(),
  ...words('ці або бо ды але як за на па да ад са зь не для пры без пад над аб пра праз аж то што калі каб гэта'),
  ...words('толькі яшчэ ужо ўжо таксама нават хаця разы між паміж тут там дзе плюс мінус памножыць падзяліць роўна больш менш'),
  ...words('адна адно адну дзве двое трое чацвёра пяцёра разам паводле пасля каля перад таму тады жа бы')])
function infer(lookup,w,plural) {
  try {
    const g = lookup?.(w,plural)
    if (g == 'm' || g == 'n' || g == 'f') return g
  } catch {}
}
function agreement(w,c,plural,one,lookup) {
  if (w.length < 2 || !/^[а-яёіўʼ'’]+$/.test(w)) return 'm'
  if (/^(гадзін|хвілін|тысяч)аў$/.test(w)) return 'f'
  if (units[w]) return feminine.test(units[w]) ? 'f' : 'm'
  if (plural && /^(крэсл|вокн|слов|канцэрт)амі$/.test(w)) return 'm'
  if (!plural) {
    if (/^сь?вяты$/.test(w)) return 'm'
    if (c == 'a' && /[ую]$/.test(w) || c == 'i' && /(ой|ай|яй|ю)$/.test(w) ||
        c == 'g' && /[ыі]$/.test(w)) return 'f'
    if (c == 'i' && /[ае]м$/.test(w) || c == 'g' && /[аяу]$/.test(w)) return 'm'
    if (!c || c == 'a') {
      if (/[оеё]$/.test(w) || neuter.has(w)) return 'n'
      if (/^(мужчына|тата|бацька|дзядуля|старшыня|суддзя)$/.test(w)) return 'm'
      if (/^(ноч|рэч)$/.test(w)) return 'f'
      if (/[бвгджзкмнпрстфхцчш]$/.test(w)) return 'm'
    }
  }
  const g = infer(lookup,w,plural) || guess(w,plural)
  if (!plural || !one || g == 'f') return g
  const form = singular[w] || (/[ае]нні$/.test(w) && w.slice(0,-1)+'е')
  return form ? infer(lookup,form,false) || 'n' : g
}
const masculinePlurals = new Set(words('сталы гады ложкі аўтамабілі метры кіламетры кілаграмы мільёны працэнты білеты пункты праекты раздзелы тэксты лісты нумары мячы сыны грамы пальцы дыскі файлы'))
function guess(w, plural) {
  if (neuter.has(w) || /[ае]нні$/.test(w)) return 'n'
  if (plural && /(?:ак|ніц)$/.test(w) && w != 'сабак') return 'f'
  if (/^(сябро[ўв]к|вучаніц|настаўніц|велічын)/.test(w)) return 'f'
  if (masculinePlurals.has(w) ||
      /^(дом|мужчын|тата|месяц|градус|дзец|дзець|дзён|аўтобус|бацьк|дзядул|старшын|суддз|дн|рубл|госц|вучн|кон|дам|сябр|чалавек|тыдн|пако|хлоп|раз|гарад|яблык|кат[ыа]|сабак|алоўк|брат|вучэбнік|тэлефон|камп’ютар)/.test(w)) return 'm'
  if (/^(гадзін|хвілін|секунд|кнізе|вуліцы)/.test(w)) return 'f'
  if (/^(дзіця|імя|жыццё|мора|сонца|поле|пытанне|прадпрыемства|паведамленне|заданне)$|[оеё]$/.test(w)) return 'n'
  if (/^(ноч|рэч|любо[ўв]|дзвер|кніг|рук|жанчын|дзяўч|машын|краін|сям[ʼ'’]|тысяч|старон|школ|кватэр|вуліц|раніцы)/.test(w)) return 'f'
  return /[аяую]$/.test(w) || (plural && /[ыі]$/.test(w)) ? 'f' : 'm'
}

const months = words('студзеня лютага сакавіка красавіка мая чэрвеня ліпеня жніўня верасня кастрычніка лістапада снежня')
const monthNames = months.concat(['ма́я','траўня','травеня','верасьня','сьнежня']).join('|')
const date = new RegExp(String.raw`(?<![\d:])(?:([0-3]?\d)( *[–—-] *| і | па | да ))?([0-3]?\d)(?:-га)? +(${monthNames})(?: +(\d{4})(?: +(года|году|г\.))?)?(?![\p{L}\d])`,'giu')

const dateRange = new RegExp(String.raw`(\d\d? (?:${monthNames})) *[–—-] *(?=\d\d? (?:${monthNames}))`,'giu')
const clockPair = /(?:[.:](?:00|1[3-9]|[2-5]\d) *(?:да|[–—-]) *$|^ *(?:да|[–—-]) *\d\d?[.:](?:00|1[3-9]|[2-5]\d))/

// Expand dot notation first, so that lists and ranges share the written-month rules.
function dotted(v,d,m,y,i,s) {
  const day = +d && +d <= [0,31,29,31,30,31,30,31,31,30,31,30,31][+m]
  if (y) {
    if (y.length == 2) y = (+y < 50 ? '20' : '19')+y
    return day ? d+' '+months[m-1]+' '+y : v
  }
  const pre = before(s,i)
  if (m.length < 2 || /[+$€−]/.test(s[i-1]) || /^(кошт|цана|курс|даўжыня|вага|версія|byn|eur|usd)$/.test(pre)) return v
  atNumber.lastIndex = i
  const after = s.slice(i+v.length,i+v.length+32)
  // Check the unit captured by quantity before interpreting a decimal as a day.
  if (atNumber.exec(s)?.[7] || /^ (?:рубл|долар|гадзін|хвілін|секунд|працэнт|градус|кілаграм|(?:кіла)?метр)/i.test(after)) return v
  const context = s.slice(Math.max(0,i-40),i)
  const hours = /(?<![а-яёіў])(?:працуе|час|графік|гадзін)[^.!?;]{0,12}(?:\d\.\d\d(?: да | *[–—-] *))?$/i.test(context) ||
    clockPair.test(context) || clockPair.test(after)
  if (d < 24 && m < 60 && (hours || /^[уўа]$/.test(pre) || !day && /^(з|да|ад)$/.test(pre))) return d+':'+m
  return day ? d+' '+months[m-1] : v
}

function dateEnd(pre,join,left,right) {
  if (/^(сёнь?ня|заўтра|[уў]чора|панядзелак|аўторак|серада|чацвер|пятніца|субота|нядзеля|дата|на|па|за)$/.test(pre)) return 'ае'
  if (pre || join == ' і ') return 'ага'
  if (/^ *[—–-]/.test(right)) return 'ае'
  if (/[:,;] *$/.test(left)) return 'ага'
  return /^ *(?:$|[.!?…/»”)])/.test(right) ? 'ае' : 'ага'
}
const cap = w => w[0].toUpperCase()+w.slice(1)
function roman(x) {
  const r = x.replaceAll('І','I').replaceAll('Х','X')
  return /^\d/.test(x) ? +x : [...r].reduce((v,l,i) => v+({I:/[VX]/.test(r[i+1])?-1:1,V:5,X:10})[l],0)
}
function calendar(s) {
  s = s.replace(/(?<![\d.])(\d\d?)\.(\d\d?)(?:\.(\d{4}|\d\d))?(?!\d|\.\d)/g,dotted)
  s = s.replace(dateRange,
    (v,a,i) => (/^(з|зь|ад)$/.test(before(s,i)) ? '' : 'з ')+a+' да ')
  s = s.replace(date,(all,first,join,day,month,year,unit,i) => {
    const pre = before(s,i), right = s.slice(i+all.length,i+all.length+16)
    const left = s.slice(Math.max(0,i-16),i)
    const stop = unit == 'г.' && pre && /^ [А-ЯЁІЎ]/.test(right)
    const end = all.includes('-га') ? 'ага' : dateEnd(pre,join,left,right)
    const last = ordinal(day,join == ' па ' ? 'ае' : join == ' да ' ? 'ага' : end)
    let days = last
    if (first) {
      const start = ordinal(first,end)
      days = /[–—-]/.test(join) ? range(start,last) : start+join+last
    }
    return days+' '+month.replace(/^мая$/i,'ма́я')+
      (year ? ' '+ordinal(year,'ага')+(unit == 'году' ? ' году' : ' года') : '')+(stop ? '.' : '')
  })
  return stops(s)
  .replace(/(?<=\()\d{4} *[–—-] *\d{4}(?=\))/g, v => {
    const [a,b] = v.split(/[–—-]/)
    return 'з '+ordinal(a,'ага')+' па '+ordinal(b,'ы')
  })
  .replace(/(?<!\d)(\d{4})\((\d)\) *[–—-] *(\d{4})/g,(v,a,k,b,i,s) => {
    if (/^ +г(?:а|г?\.)/.test(s.slice(i+v.length))) return a+'–'+b
    return 'з '+ordinal(a,'ага')+' ці '+ordinal(k,'ага')+' па '+ordinal(b,'ы')+' год'
  })
  .replace(/(?<!\p{L})([УуЎў] (?:1\d|20)\d\d) (?=[а-яёіў]+(?:лі|ла|ўся|лася|ліся|ецца|ыў)(?!\p{L})|[–—] [а-яёіў])/gu,'$1 годзе ')
  .replace(/(?<!\d)(\d{2,4})-(я|х) +гг\./gu, (_,n,e,i,s) => {
    if (e == 'я') return ordinal(n,'ыя')+' гады'
    return ordinal(n,'ых')+(/^[уў]$/.test(before(s,i)) ? ' гадах' : ' гадоў')
  })
  .replace(/(?<!\d)(\d{4})(?= +(?:па|да) +\d{4} +г)/gu, (_,a) => ordinal(a,'ага'))
  .replace(/(?<!\d)(\d{2})(\d\d) *[–—-] *(\d\d)(?= +(?:гг\.|гадах|гады|гадоў))/gu,
    (_,century,a,b) => century+a+'–'+(+century+(+b < +a))+b)
  .replace(/(?<!\d)(\d{3,4})(?: *[–—-] *(\d{3,4}))? *(гг?\.|гадоў|гадах|гады|годзе|года|году|годам|год|гаду)(?![\p{L}\d])/giu,
    (all,a,b,unit,i,s) => {
      const pre = before(s,i), loc = /^[уў]$/.test(pre), gen = pre == 'перапіс' || grammaticalCase(pre,'') == 'g'
      if ((a.length < 4 || !b) && /^(гады|гадоў)$/.test(unit)) return all
      if (!b && unit == 'год' && a.length < 4) return all
      if (!b && a.length < 4 && !loc && !gen && unit == 'г.' && !/^ *(?:да )?н\./.test(s.slice(i+all.length,i+all.length+10))) return all
      if (b) {
        if (loc) return ordinal(a,'ым')+' — '+ordinal(b,'ым')+' гадах'
        return (pre == 'з' ? '' : 'з ')+ordinal(a,'ага')+' па '+ordinal(b,'ы')+' год'
      }
      if (unit.endsWith('.')) unit = unit == 'гг.' ? loc ? 'гадах' : gen ? 'гадоў' : 'гады' : loc ? 'годзе' : gen ? 'года' : 'год'
      const end = ({годзе:'ым', года:'ага', году:'ага', годам:'ым', гаду:'аму', гадах:'ых', гадоў:'ых', гады:'ыя'})[unit] || 'ы'
      return ordinal(a,end)+' '+unit
    })
  .replace(/(?<![\p{L}\p{M}\d])([XІIVХ]{1,7}|\d\d?)(?: *[–—-] *([XІIVХ]{1,7}|\d\d?))?( «[А-ЯЁІЎ]»)? +(ст(?:ст)?\.(?! *м\.)|стагоддз[еяіу]|клас(?:е|а|у|ам)?|курс(?:е|а|у)?|паверсе)(?!\p{L})/gu,
    (all,x,y,label,w,i,s) => {
      const pre = before(s,i)
      if (w.endsWith('.')) {
        const loc = /^[уў]$/.test(pre)
        const gen = grammaticalCase(pre,'') == 'g' || /^(канцы|пачатку|сярэдзіне|гады|гадах|палове|касцёл|храм|царква|помнік|будынак|замак|палац)$/.test(pre)
        w = 'стагоддз'+(y ? loc ? 'ях' : gen ? 'яў' : 'і' : loc ? 'і' : gen ? 'я' : 'е')
      }
      const end = /[ая]ў?$/.test(w) ? 'ага' : w == 'стагоддзе' ? 'ае' : /([еі]|ам|ях)$/.test(w) ? 'ым' : /у$/.test(w) ? 'аму' : 'ы'
      return ordinal(roman(x),end)+(y ? ' — '+ordinal(roman(y),end) : '')+(label || '')+' '+w
    })
  .replace(/(?<![\p{L}\p{M}])([А-ЯЁІЎа-яёіў]+) +([XІIVХ]{1,7})(?!\p{L})/gu,(all,w,x) => {
    const n = roman(x)
    if (/^(том|раздзел|частка|кніга|глава|акт|тэрмін|томік)$/i.test(w))
      return w+' '+ordinal(n,w.endsWith('а') ? 'ая' : 'ы')
    if (/^[ІХ]$/.test(x) || !/^[А-ЯЁІЎ][а-яёіў]+$/.test(w)) return all
    return w+' '+cap(ordinal(n,/[ая]$/.test(w) ? 'ая' : 'ы'))
  })
  .replace(/(?<!\d)(\d+)-(ага|га|аму|му|м|ы|і|я|ая|ае|е|ую|ю|ыя|ія|ых|іх|х|й)(?!\p{L})/gu,
    (_,n,e,i,s) => ordinal(n, e == 'я' && /^(?: +гад| +стагодд)/.test(s.slice(i+_.length)) ? 'ыя' :
      ({га:'ага',му:'аму',м:'ым',і:'ы',я:'ая',е:'ае',ю:'ую',ія:'ыя',іх:'ых',х:'ых',й:'ай'})[e] || e))
}

// In compounds the inflected parts run together, with special stems for 1, 100 and 1000.
function compound(n,w) {
  if (+n == 100 && w.endsWith('дз')) return 'ста'+w
  const stem = number(n,'','g').replace(/адной тысячы|тысячы?/g,'тысяча')
    .replace(/аднаго/g,'адна').replace(/(?<![\p{L}\p{M}])ста(?= |$)/gu,'сто').replaceAll(' ','')
  return stem+w
}

// Resolve these before 'ст.' can become a century or 'л' a litre.
const law = {
  п:['пункт','пункта','пункце'], пп:['падпункт','падпункта','падпункце'],
  ч:['частка','часткі','частцы'], арт:['артыкул','артыкула','артыкуле']
}
function references(s) {
  return s.replace(/(?<!\p{L})(?:пп?|ч|арт)\. *\d+(?: (?:пп?|ч|арт)\. *\d+)*/giu,
    (v,i) => {
      const pre = before(s,i)
      let k = grammaticalCase(pre,'') == 'g' ? 1 : /^[уў]$/.test(pre) ? 2 : 0
      return v.replace(/([а-я]+)\. *(\d+)/gi,(_,w,n) => {
        const name = law[w.toLowerCase()][k]
        k = 1
        return name+' '+number(n)
      })
    })
    .replace(/(?<![\d.,/])(\d+)(?:([/.,])(\d+))? *(ч|ст)\. *(л\.|лыж(?:к[аіу]|ак)(?!\p{L}))/giu,
      (_,n,sep,f,k,w,i) => {
        const pre = before(s,i), stem = k.toLowerCase() == 'ч' ? 'чайн' : 'сталов'
        const gen = grammaticalCase(pre,'') == 'g'
        const acc = w.endsWith('у') || /^(на|па|за)$/.test(pre) ||
          /(?:^| )(?:дадайце|вазьміце|уліце|усыпце|пакладзіце) (?:[^!?;]* і )?$/i.test(s.slice(Math.max(0,i-72),i))
        const c = gen ? 'g' : acc ? 'a' : ''
        if (f) {
          const value = sep != '/' && +n == 1 && /^50*$/.test(f) ? 'паўтары' : amount(n,f,null,c,'f',sep == '/')
          return value+' '+stem+'ай лыжкі'
        }
        const end = count(n) ? gen || count(n) == 2 ? 'ых лыжак' : 'ыя лыжкі'
                            : gen ? 'ай лыжкі' : acc ? 'ую лыжку' : 'ая лыжка'
        return number(n,'f',c)+' '+stem+end
      })
}

// 'а' can also mean 'but'. Require a time cue in the preceding words.
const hourCue = /^(пачатак|канец|сустрэ|сустра|прыйш|вярну|прыбы|збяр|збор|прыход|прыед|пачн|канцэрт|выйдз|будз|старт|чака|адбудз)/
const scoreCue = /(?:^| )(?:лік(?:ам)?(?!\p{L})|рахун[ак]|вынік(?!\p{L})|перамаг|прайгра|згулял|нічы[яю])/u
function time(s) {
  s = s.replace(/(?<![\p{L}\p{M}\d])([УуЎў] )?(\d\d?)[:.]([0-5]\d) *[–—-] *(\d\d?)[:.]([0-5]\d)(?!\d)/gu, (all,pre,h,m,k,t,i,s) => {
      if (+h > 23 || +k > 23 || !all.includes(':') && !/^(працуем|працуе|графік|час)$/.test(before(s,i))) return all
      const clock = (v,u) => measure(v,u,'g')
      const at = (h,m) => clock(h,'гадзін')+(+m ? ' '+clock(m,'хвілін') : '')
      const from = /^(з|ад)$/.test(before(s,i)) ? '' : pre == 'У ' ? 'З ' : 'з '
      return from+(!+m && !+t ? number(h,'f','g') : at(h,m))+' да '+at(k,t)
    })
  s = s.replace(/(?<!\p{L})([аА]) ([01]?\d|2[0-4]) гадз\./gu,'$1 $2 гадзіне')
    .replace(/(?<!\p{L})([аА]) ([01]?\d|2[0-4])(?!\d|[:.,]\d|[-–])/gu,
    (v,a,h,i,s) => {
      const phrase = s.slice(Math.max(0,i-48),i).toLowerCase().split(/[,.!?;:]/).at(-1)
      const hour = /^ гадзіне(?!\p{L})/u.test(s.slice(i+v.length)) || phrase.trim().split(' ').slice(-4).some(w => hourCue.test(w))
      return hour ? a+' '+ordinal(h,'ай') : v
    })
  return s.replace(/(?<!\d)(\d{1,2}):(\d{1,2})(?::(\d\d))?(?!\d)/g, (all,h,m,sec,i) => {
    const pre = before(s,i)
    const context = s.slice(Math.max(0,i-72),i).split(/[.!?;]/).at(-1).toLowerCase()
    if (pre == 'за' && !sec && m.length == 2 && m < 60 && /(?:прабег|праплы|праех|пераадол|дыстанцы|\d *к?м )/.test(context))
      return measure(h,'хвілін','a')+' '+measure(m,'секунд','a')
    if (m.length < 2 || +m >= 60 || +h > 23 ||
        !/^(у|ў|а|з|да|ад)$/.test(pre) && scoreCue.test(context))
      return number(h)+' : '+number(m)
    if (pre == 'а') return ordinal(h,'ай')+(+m ? ' '+number(m) : '')
    const c = grammaticalCase(pre,'')
    const clock = (v,u) => number(v,'f',c)+' '+noun(u,v,c)
    return clock(h,'гадзін')+(+m || sec ? ' '+clock(m,'хвілін') : pre ? '' : ' роўна')+(sec ? ' '+clock(sec,'секунд') : '')
  })
}

const units = {
  'км/г':'кіламетр', 'м/с':'метр', км:'кіламетр', м:'метр', дм:'дэцыметр', см:'сантыметр', мм:'міліметр',
  кг:'кілаграм', г:'грам', мг:'міліграм', л:'літр', мл:'мілілітр', га:'гектар',
  гб:'гігабайт', мб:'мегабайт', кб:'кілабайт', хв:'хвілін', с:'секунд', гадз:'гадзін',
  '°':'градус', '%':'працэнт', тыс:'тысяч', млн:'мільён', млрд:'мільярд',
  экз:'экзэмпляр', руб:'руб', byn:'руб', кап:'капеек', '$':'долар', usd:'долар', '€':'еўра', eur:'еўра'
}
const measure = (v,u,c) => number(v,feminine.test(u) ? 'f' : 'm',c)+' '+noun(u,v,c)
function distance(m,c) {
  if (m == 1500) return 'паўтара кіламетра'
  if (m < 1000) return measure(m,'метр',c)
  const tail = m%1000
  return measure(Math.floor(m/1000),'кіламетр',c)+(tail ? ' '+measure(tail,'метр',c) : '')
}
function fractionEnd(a,c) {
  const k = count(a)
  if (c == 'a' && !k) return 'ую'
  if (c && c != 'a') return k ? ({i:'ымі',d:'ым'})[c] || 'ых' : 'ай'
  return ['ая','ыя','ых'][k]
}
function fraction(a,b,c) {
  return number(a,'f',c)+' '+ordinal(b,fractionEnd(a,c))
}
const halfUnits = new Set(words('літр мілілітр кілаграм грам метр сантыметр мільён мільярд тысяч гадзін хвілін секунд гектар'))
const halfWords = new Set(words('года году дня месяца тыдня кілаграма літра метра кіламетра мільёна мільярда гадзіны хвіліны секунды тысячы тоны шклянкі'))
const pluralMeasures = new Set(words('гады дні месяцы тыдні кілаграмы літры метры кіламетры мільёны мільярды'))
function halves(s) {
  return s.replace(/(?<![\d.,/])(?:0[.,]50*|1\/2) *(шклянкі|літра|кілаграма|гадзіны|л|кг)(?!\p{L})/giu,
    (_,w) => 'паў'+({л:'літра',кг:'кілаграма'}[w.toLowerCase()] || w))
    .replace(/(?<![\d.,/])1\/([24]) фіналу(?!\p{L})/giu, (v,d,i) => {
      const gen = grammaticalCase(before(s,i),'') == 'g'
      if (d == '2') return gen ? 'паўфіналу' : 'паўфінал'
      return gen ? 'чвэрці фіналу' : 'чвэрць фіналу'
    })
}
function amount(a, f, u, c, gender, slash) {
  if (!f && !u && /^0\d/.test(a)) return digits(a)
  if (a.length > 12 || f?.length > 12) return digits(a)+(f ? ' коска '+digits(f) : '')+(u ? ' '+noun(u,5) : '')
  if (slash) return fraction(a,f,c)+(u ? ' '+noun(u,1,'g') : '')
  if ((u == 'долар' || u == 'еўра' || u == 'руб') && f?.length <= 2) {
    const cents = +f.padEnd(2,'0')
    return measure(a,u,c)+(cents ? ' '+measure(cents,u == 'руб' ? 'капеек' : 'цэнт',c) : '')
  }
  if (f) {
    if (/^50*$/.test(f) && halfUnits.has(u) && +a) {
      if (+a == 1) return (feminine.test(u) ? 'паўтары ' : 'паўтара ')+noun(u,1,'g')
      return number(a,gender,c)+' з паловай '+noun(u,a,c)
    }
    const tail = f.length < 10 ? fraction(f,10**f.length,c) : digits(f)
    return number(a,'f',c)+' цэл'+fractionEnd(a,c)+' і '+tail+(u ? ' '+noun(u,1,'g') : '')
  }
  return u ? measure(a,u,c) : number(a,gender,c)
}

// Match the suffix together with the value. A range shares the final noun.
function range(a,b) {
  return a + ((a+b).includes(' ') ? ' — ' : '-') + b
}
const quantity = /(\d+)(?:([.,/])(\d+))?(?: *[–—-] *(\d+)(?:([.,/])(\d+))?)?(?: *(°(?: *[cсf](?!\p{L}))?|[%$€]|(?:км\/г|м\/с|[ксмд]?м[²³]?|мг|кг|г|мл|л|га|[гмк]б|хв\.?|с|гадз\.?|тыс\.?|млн\.?|млрд\.?|экз\.?|руб\.?|кап\.?|byn|eur|usd)(?![\p{L}\d])))?/giu
const atNumber = new RegExp(quantity,'iyu')
const two = v => count(v) == 1 && v%10 == 2
function quantities(s, lookup) {
  s = halves(s).replace(/(\d) +кв\. *([ксмд]?м)(?!\p{L})/giu,'$1 $2²')
    .replace(/(\d) +г\.(?= +[а-яёіў])/gu,'$1 г')
  return s.replace(quantity, (all,a,sep,f,b,sep2,t,suffix,i) => {
    const key = suffix?.toLowerCase().replace(/[. ]/g,'') || ''
    const unit = /[²³]$/.test(key) ? units[key.slice(0,-1)]+key.at(-1) : units[key[0] == '°' ? '°' : key]
    const extra = ({'км/г':' за гадзіну','м/с':' за секунду','°c':' Цэльсія','°с':' Цэльсія','°f':' Фарэнгейта'})[key] || ''
    const pre = before(s,i)
    const after = s.slice(i+all.length,i+all.length+64)
    const shared = /^ да [+-]?\d+ /.test(after)
    const next = after.replace(/^ да [+-]?\d+ /,' ').replace(/^ [а-яёіў]+(?:ыя|ія|ых|іх|ымі|імі) /iu,' ')
      .match(/^ ([\p{L}\u0301ʼ'’]+)/u)?.[1].toLowerCase().replaceAll('\u0301','') || ''
    const w = skip.has(next) ? '' : next
    const label = /[№§#] *$/.test(s.slice(Math.max(0,i-8),i)) ||
      /^(артыкул|пункт|падпункт|нумар|раздзел)[аеу]?$/.test(pre)
    let c = label ? undefined : grammaticalCase(pre,unit ? '' : w,b || a)
    if (!label && !unit && count(a) == 1 && /(?:аў|оў|яў|ак|ят|ей|ат|ніц)$/.test(w) &&
        /(?:^| )(?:убачы(?:ў|л[аі])|аддам|шукаем|запрасілі|бачылі) [^.!?;]*$/i.test(s.slice(Math.max(0,i-72),i))) c = 'g'
    const one = count(a) == 0 || count(b) == 0
    let gender
    if (unit) gender = feminine.test(unit) ? 'f' : 'm'
    else if (!label && !f && !t && (one || two(a) || two(b)))
      gender = agreement(w,c,!!b || shared || !one,one,lookup)
    let result
    if (b) {
      result = range(amount(a,f,null,c,gender,sep == '/'),amount(b,t,null,c,gender,sep2 == '/'))
      if (unit) result += ' '+noun(unit,t ? 1 : b,t ? 'g' : c)
    } else if (!unit && sep != '/' && /^50*$/.test(f) && +a && (halfWords.has(w) || pluralMeasures.has(w))) {
      const fem = !pluralMeasures.has(w) && /[ыі]$/.test(w)
      result = +a == 1 ? fem ? 'паўтары' : 'паўтара' : number(a,fem ? 'f' : 'm',c)+' з паловай'
    } else if (sep == '/' && /^(дом|д|кватэра|корпус)$/.test(pre)) {
      result = number(a)+' дроб '+number(f)
    } else if (sep == '/' && +a + +f == 100) {
      result = number(a)+' на '+number(f)
    } else if (a <= 999999 && sep != '/' && (key == 'м' && !f || key == 'км' && (!f || f.length <= 3))) {
      result = distance(key == 'м' ? +a : a*1000 + +(f || '').padEnd(3,'0'),c)
    } else result = amount(a,f,unit,c,gender,sep == '/')
    const left = i && /\p{L}/u.test(s[i-1]) ? ' ' : ''
    const right = /\p{L}/u.test(s[i+all.length] || '') ? ' ' : ''
    return left + result + extra + right
  })
}

function phones(s) {
  // A three-digit area code takes a six-digit local number, e.g. +375 152 74-12-34.
  return s.replace(/(?<=\d)_(?=\d)/g,' ').replace(/(?<!\d)(?:(\+?375|8|\+\d{1,3})[ -]?)?\(?(0?\d{2,3})\)?[ -]?(\d{2,3})[ -](\d\d)[ -](\d\d)(?!\d)|\+375 *\(?(\d{2})\)? *(\d{3})(\d{2})(\d{2})(?!\d)|(?<!\d)\d{3}-\d\d-\d\d(?!\d)/g,
    (all,p,a,b,c,d,x,y,z,t) => {
      const blocks = x ? ['+375',x,y,z,t] : a ? [p,a,b,c,d] : all.split('-')
      return blocks.filter(Boolean).map(v => {
        if (v[0] == '+') return 'плюс '+number(v)
        if (/^0[1-9]\d\d?$/.test(v)) return 'нуль '+number(v)
        return v[0] == '0' ? digits(v) : number(v)
      }).join(' ')
    })
}

function alphabet(letters, values) {
  const list = words(values)
  return Object.fromEntries(Array.from(letters, (l,i) => [l,list[i]]))
}
const names = alphabet('АБВГДЕЁЖЗІЙКЛМНОПРСТУЎФХЦЧШЫЬЭЮЯ',
  'а бэ вэ гэ дэ е ё жэ зэ і йот ка эл эм эн о пэ эр эс тэ у ў эф ха цэ чэ ша ы ь э ю я')
names.Ў = 'у нескладовае'
names.Ь = 'мяккі знак'
const spell = s => Array.from(s,l => names[l] || l).join(' ')
const letters = new Set(words('БДУ БНТУ БДПУ БДЭУ БДУІР МНС ЕС ААН ЗША БССР СССР ЕЗ РФ РБ КДБ МЗС АЗС ТАА СМІ ВНУ АБСЕ МВФ АТН ЦВК БНР АП АПК АГП АНТ ЭЗ АБФ АНФ'))
const spoken = {СУ:'су',ТЭЦ:'Тэц',ЖЭС:'Жэс',МУС:'Мус',ДАІ:'Даі́',НАТА:'На́та',АЭС:'Аэ́с',ЮНЕСКА:'Юне́ска',СШ:'сярэдняя школа'}
const people = {'ЯКупалы':'Янкі','ЯКоласа':'Якуба','МБагдановіча':'Максіма','ФСкарыны':'Францыска'}
const stressed = s => s.replace(/[аеёіоуыэюя](?=[^аеёіоуыэюя]*$)/,'$&́')
function initials(s) {
  return s.replace(/(?<![\p{L}\p{M}])(Дж|[А-ЯЁІЎ])\. *([А-ЯЁІЎ][а-яёіў]+)/gu,
    (all,a,w) => a == 'Дж' ? 'Джэй '+w : people[a+w] ? people[a+w]+' '+w : all)
    .replace(/(?<![\p{L}\p{M}])([А-ЯЁІЎ])\. *(?:([А-ЯЁІЎ])\. *)?(?=[А-ЯЁІЎ][а-яёіў])/gu,
    (all,a,b,i,s) => a == 'Г' && !b && /^(Мінск|Брэст|Гродн|Гомел|Магілёў|Віцебск)/.test(s.slice(i+all.length,i+all.length+10)) ? all : spell(a+(b || ''))+' ')
    .replace(/(?<![\p{L}\u0301])[А-ЯЁІЎ]{2,}(?![\p{L}\u0301])/gu, w =>
      spoken[w] || (letters.has(w) || !/[АЕЁІОУЫЭЮЯ]/.test(w) ?
        stressed(spell(w).replaceAll(' ','')) : w))
}

const saints = new Set(words('Ганна Алена Барбара Марта Сафія Анастасія Марыя Люцыя Вольга Кацярына Тэрэза Ядвіга'))
function saint(name) {
  if (saints.has(name)) return 'святая'
  if (/[ао]ў$/.test(name)) return 'святых'
  if (/[ыі]$/.test(name)) return 'святой'
  if (/[ая]$/.test(name)) return 'святога'
  return 'святы'
}
const languages = {
  сербск:'сербску', англ:'англійску', ням:'нямецку', венг:'венгерску', славацк:'славацку', бел:'беларуску',
  франц:'французску', ісп:'іспанску', польск:'польску', італ:'італьянску', чэш:'чэшску', лац:'лацінску'
}
const short = {
  тэл:'тэлефон', п:'пункт', пп:'падпункт', 'рт.сл':'ртутнага слупа',
  г:'горад', гг:'гады', вул:'вуліца', пр:'праспект', пл:'плошча', д:'дом', кв:'кватэра',
  стар:'старонка', гл:'глядзі', напр:'напрыклад', ст:'стагоддзе', тыс:'тысяч', млн:'мільён', млрд:'мільярд',
  праф:'прафесар', акад:'акадэмік', рэж:'рэжысёр', сьв:'сьвяты', св:'святы', інш:'іншыя', руб:'рубель', кап:'капейка', хв:'хвіліна',
  'іг.д':'і гэтак далей','т.зв':'так званы','г.зн':'гэта значыць','іг.п':'і гэтак падобнае','н.э':'нашай эры'
}
function abbreviations(s) {
  return s.replace(/(?<!\p{L})ст\. *м\./giu,(v,i) => {
    const pre = before(s,i)
    return 'станцы'+(grammaticalCase(pre,'') == 'g' || /^(на|у|ў|па)$/.test(pre) ? 'і' : 'я')+' метро'
  })
    .replace(/(?<!\p{L})(пр-т|б-р|р-н|к-т|т\/с|с\/г)(?!\p{L})\.?/giu,(v,k,i,s) => {
      const pre = before(s,i)
      const form = grammaticalCase(pre,'') == 'g' ? 'g' : /^(на|у|ў|па)$/.test(pre) ? 'l' : ''
      const root = {'пр-т':'праспект','б-р':'бульвар','р-н':'раён','к-т':'кінатэатр'}[k.toLowerCase()]
      if (!root) {
        if (k.toLowerCase() == 'т/с') return 'тээ́с'
        const noun = s.slice(i+v.length).match(/^ ([а-яёіў]+)/i)?.[1] || ''
        return 'сельскагаспадарч'+(/[ыі]$/.test(noun) ? 'ыя' : /[ое]$/.test(noun) ? 'ае' : /[ая]$/.test(noun) ? 'ая' : 'ы')
      }
      const w = noun(root,1,form)
      return /^[А-Я]/.test(k) ? cap(w) : w
    })
    .replace(/(?<!\p{L})сац\. *пед(?!\p{L})\.?/giu,'сацыяльны педагог')
    .replace(/(?<![\p{L}\p{M}])(рт\. *сл|і +г\. *[дп]|т\. *зв|г\. *зн|н\. *э|[а-яёіў]{1,7})\.|(?<![\p{L}\p{M}])(млн|млрд)(?!\p{L})/giu,
    (all,a,b,i,s) => {
      const k = (a || b).toLowerCase().replaceAll(' ','')
      if (languages[k]) return 'па-'+languages[k]
      if (!short[k]) return all
      const pre = before(s,i)
      const next = s.slice(i+all.length,i+all.length+28)
      if (k == 'д' && /^ +[А-ЯЁІЎ]/.test(next)) return 'вёска'
      if (k == 'св' || k == 'сьв') {
        const name = next.match(/^ +([А-ЯЁІЎ][а-яёіў]+)/)?.[1] || ''
        const title = saint(name).replace('св',k)
        return /вул\. $/i.test(s.slice(Math.max(0,i-5),i)) && a[0] == 'С' ? cap(title) : title
      }
      if (k == 'т.зв' && /^ +[а-яёіў]+[ая](?!\p{L})/iu.test(next)) return 'так званая'
      if (/^(у|ў|на|па)$/.test(pre)) {
        const loc = ({г:'горадзе', вул:'вуліцы', пр:'праспекце', пл:'плошчы', стар:'старонцы'})[k]
        if (loc) return loc
      }
      if (/^(да|з|ад)$/.test(pre)) return ({г:'горада', вул:'вуліцы', пр:'праспекта', пл:'плошчы'})[k] || short[k]
      return short[k]
    })
}

const familiar = new Map(Object.entries({
  iphone:'айфон', ipad:'айпад', apple:'эпл', google:'гугл', youtube:'ютуб', 'wi-fi':'вай-фай', wifi:'вай-фай',
  usb:'юэсбі́', email:'імэйл', 'e-mail':'імэйл', facebook:'фэйсбук', instagram:'інстаграм', twitter:'тві́тар',
  telegram:'тэлеграм', microsoft:'майкрасофт', windows:'віндаўс', android:'андроід', whatsapp:'ватсап',
  chatgpt:'чат джыпіці́', ai:'эйа́й', openai:'оўпэн эйа́й', claude:'клод', it:'айці́', sms:'эсэмэ́с',
  gps:'джыпіэ́с', pdf:'пэдээ́ф', cd:'сідзі́', dvd:'дзівідзі́', html:'эйчціэмэ́л', http:'эйчціціпі́',
  bmw:'бээмвэ́', beatles:'бітлз', cafe:'кафе́', bbc:'бібісі́', cnn:'сіэнэ́н', tiktok:'цікток',
  netflix:'нэтфлікс', tesla:'тэсла', amazon:'амазон', meta:'мэта', samsung:'самсунг', spacex:'спэйс ікс',
  // Frequent names and words in the news sections of UD Belarusian HSE.
  covid:'кавід', nexta:'нехта', brutto:'брута', reuters:'ройтэрс', dzieciuki:'дзецюкі',
  international:'інтэрнэ́шнл', nato:'на́та', premium:'прэміум', daeryook:'тэрук', aju:'аджу',
  law:'ло', firm:'фёрм', who:'ху', the:'зэ', press:'прэс', pussy:'пусі', riot:'ра́ят',
  viber:'вайбер', mcdonalds:'макдональдс', regnum:'рэ́гнум', velcom:'вэлком', dana:'дана',
  holdings:'холдынгс', amnesty:'э́мнэсці', vpn:'віпіэ́н', hyundai:'хёндэ', litesound:'лайтсаўнд',
  skype:'скайп', company:'ка́мпані', soundcloud:'са́ўндклаўд', deutsche:'дойчэ', welle:'вэле',
  mercedes:'мерседэс', live:'лайв', wargaming:'варгеймінг', fb:'эфбі́', vk:'вэка́', kfc:'кейэфсі́',
  london:'лондан', me:'мі', mother:'мазэр', we:'уі', are:'ар', heroes:'хіраўз', news:'ньюз',
  leibonik:'лейбонік', banska:'банска', stiavnica:'шцьяўніца', schemnitz:'шэмніц', selmecbanya:'шэлмецбанья',
  fipresci:'фіпрэсі', prize:'прайз', bycard:'байкард', piano:'піяна',
  general:'джэ́нэрал', premier:"прэм'ер", wta:'дабльюціэ́й', atp:'эйціпі́', nba:'энбіэ́й', fifa:'фі́фа', uefa:'уе́фа', motors:'мотарз', rangers:'рэйнджэрз', football:'футбол',
  music:"м'юзік", stories:'сторыз', festival:'фестываль', kitchen:'кі́чэн', stuff:'стаф', only:'оўнлі',
  docs:'докс', volunteer:'валанцір', artsiadziba:'артсядзіба', zviazda:'звязда', eu:'еў',
  russia:'раша', maps:'мэпс', today:'тудэй', brain:'брэйн', hub:'хаб', powidoki:'павідокі', superbullz:'супербулз',
  mauzer:'маўзер', torvald:'торвальд', akute:'акутэ', volski:'вольскі', belmounyja:'белмоўныя', freetour:'фрытур',
  euroradio:'еўрарадыё', club:'клаб',
  test:'тэст', user:'юзер', www:'даблʼюдаблʼюдаблʼю́', by:'бай', com:'ком', org:'орг', net:'нэт', example:'ігзампл', mail:'мэйл', gmail:'джымэйл'
}))
const letterNames = words('эй бі сі дзі і эф джы эйч ай джэй кей эл эм эн оў пі кʼю ар эс ці ю ві даблью экс уай зэд')
const sounds = alphabet('abcdefghijklmnopqrstuvwxyz','а б к д е ф г х і дж к л м н о п к р с т у в в кс ы з')
Object.assign(sounds,{sh:'ш',ch:'ч',th:'т',ph:'ф',sch:'ш',zh:'ж',kh:'х',ck:'к',qu:'кв',oo:'у',ee:'і',ea:'і',ay:'эй',ye:'е',ya:'я',yu:'ю',yo:'ё'})
const catalogs = new Set(words('NGC UGC MCG ZWG PGC IC ESO HD HIP'))
const englishLetter = l => letterNames[l.toLowerCase().charCodeAt(0)-97]
const spellEnglish = w => stressed(Array.from(w,englishLetter).join(''))
function catalogNumbers(s) {
  return s.replace(/(?<!\p{L})([A-Z]{2,5}) *(\d+(?:[.-]\d+)*)(?![\p{L}\d])/gu,
    (v,w,n) => {
      if (!catalogs.has(w) && (familiar.has(w.toLowerCase()) || /^(USD|EUR|BYN|[XIV]+)$/.test(w))) return v
      return spellEnglish(w)+' '+n.replace(/\d+/g,x => number(x)).replaceAll('.',' кропка ')
    })
}
function readLatin(w) {
  if (catalogs.has(w) || w == 'SBa') return spellEnglish(w)
  if (!familiar.has(w.toLowerCase()) && /^[A-Z][a-z]+[A-Z]{2,}$/.test(w))
    return w.split(/(?<=[a-z])(?=[A-Z])/).map(latin).join('')
  return w.length == 1 ? englishLetter(w) : latin(w)
}
function latin(w) {
  const key = w.toLowerCase()
  return familiar.get(key) || key.replace(/(?<=[a-z][^aeiouy])e$/,'').replace(/(?<!a)y$/,'і')
    .replace(/sch|sh|ch|th|ph|zh|kh|ck|qu|oo|ee|ea|ay|ye|ya|yu|yo|[a-z]/g,
      (x,i) => x == 'c' && /[eiy]/.test(key[i+1] || '') ? 'с' :
        x == 'u' && /[aeo]/.test(key[i-1] || '') && !/[aeiouy]/.test(key[i+1] || '') ? 'ў' : sounds[x])
    .replace(/(?<=[рчшж])ю/g,'у').replace(/(?<=[тдрчшж])е/g,'э').replace(/(?<=[рчшж])і/g,'ы').replace(/([тд])і/g,(_,l) => l == 'т' ? 'ці' : 'дзі')
}
const twins = Object.fromEntries(Array.from('iaoepcxykmbhtIAOEPCXYKMBHT', (l,i) => [l,'іаоерсхукмвнтІАОЕРСХУКМВНТ'[i]]))
function mixed(s) {
  return s.replace(/[\p{L}\u0301]+/gu,w => {
    if (/^[XІIVХ]+$/.test(w) || !/[а-яёіў]/i.test(w)) return w
    return w.replace(/[a-z]/gi,l => twins[l] || latin(l))
  })
}
function domainPart(w) {
  if (w.length == 1) return englishLetter(w)
  if (w.length < 5 && !/[aeiouy]/i.test(w) && !familiar.has(w.toLowerCase())) return spellEnglish(w)
  return latin(w)
}
function address(v) {
  if (/^[A-Z]\.[A-Z][a-z]{2,}$/.test(v)) return (v[0] == 'O' ? 'о' : englishLetter(v[0]))+' '+latin(v.slice(2))
  const [host,...path] = v.replace(/^https?:\/\//i,'').replace(/^www\.(?!.*@)/i,'').split(/[?#]/,1)[0].split('/')
  const site = host.replace(/[a-z]+/gi,domainPart)
    .replace(/[.@_-]/g,l => ' '+({'.':'кропка','@':'слімак','_':'падкрэсліванне','-':'злучок'})[l]+' ')
  if (host.includes('@')) return site
  if (/^(goo\.gl|bit\.ly|t\.co|tinyurl\.com|is\.gd|ow\.ly|youtu\.be)$/i.test(host)) return 'спасылка'
  // Telegram post URLs carry the channel name before the post number.
  const last = path.filter(Boolean).at(-1)
  const name = /^t\.me$/i.test(host) && /^\d+$/.test(last) ? path[0] : last
  if (!name || /\./.test(name)) return site
  if (path.length > 3 || /^(watch|viewer|viewform)$/i.test(name)) return 'спасылка на '+site
  if (name.length < 2 || name.length > 28 || !/^[a-zа-яёіў]+(?:[_-][a-zа-яёіў]+)*$/i.test(name) ||
      !/[aeiouyаеёіоуыюяэ]/i.test(name) || /[a-z][A-Z]{2}|[A-Z][a-z][A-Z]/.test(name)) return site
  const label = name.split(/[_-]/).map(w => /^[a-z]/i.test(w) ? latin(w) : w).join(' ')
  return (/^instagram\.com$/i.test(host) ? 'інстаграм' : site)+', '+label
}
function addresses(s) {
  return s.replace(/(?<![\w@.+-])(?:https?:\/\/)?(?:[\w.+-]+@)?(?:[\w-]+\.)+[a-z]{2,}(?:[/?#][\wа-яёіў./?#=%&+-]*[\wа-яёіў/-]|\/)?(?!\w)/gi,address)
}

const signs = {
  '№':'нумар','§':'параграф','&':'і','+':'плюс','=':'роўна','%':'працэнт','°':'градус',
  '@':'слімак','#':'рашотка','/':'слэш','*':'зорачка','™':'таварны знак','€':'еўра','$':'долар',
  '<':'менш за','>':'больш за','×':'памножыць на','÷':'падзяліць на','−':'мінус'
}
const foreign = /[^абвгдеёжзійклмнопрстуўфхцчшыьэюяґ\u0301ʼ'’‘“”„«»"(),.?!:;—… -]+/giu
const dash = /-{2,}|(?<![\p{L}\u0301])-|-(?!\p{L})/gu
function clean(s) {
  return s.replaceAll('–','—')
    .replace(/(?<=[а-яёіў]{3})\/(?=[а-яёіў]{3})/giu,' або ')
    .replace(/[№§&+=%°@#/*™€$<>×÷−]/g, l => ' '+signs[l]+' ')
    .replace(foreign,' ')
    .replace(dash,' — ')
    .replace(/\s+/gu,' ').replace(/ +([,.?!:;)»…])/g,'$1').replace(/([«(]) +/g,'$1').trim()
}

// A full stop can belong both to an abbreviation and to the sentence.
function stops(s) {
  return s.replace(/(?<![\p{L}\p{M}\d])(?:хв|гадз|руб|кап|экз|млн|млрд|інш|г\. *[дп]|\d+ (?:гг?|тыс)|[XIVХІ]+ ст)\.(?= [«"“]?[А-ЯЁІЎA-Z\d])/gu,
    (v,i) => {
      if (/^(руб|гадз|хв)\.$/.test(v) && /^ \d+ (кап|хв|с)(?!\p{L})/u.test(s.slice(i+v.length,i+v.length+20))) return v
      if (/^\d+ г/.test(v) && /(?:^|[.!?…] )[УуЎў] $/.test(s.slice(Math.max(0,i-5),i))) return v
      return v+'.'
    })
}

// Standalone dictionary entries are fragments. In sentences, capitalize expansions
// and use ў after a new vowel, leaving words already written that way alone.
function finish(s,source) {
  const head = /(?:^|[.!?…]["»”)]* )["«“(]*([а-яёіў]*)/gu
  if (/[.!?…]["»”)]*(?: |$)/.test(s)) {
    const written = source.match(head)
    // Abbreviation dots may disappear. Compare by position only for aligned heads.
    const aligned = written.length == s.match(head).length
    const unchanged = new Set(written)
    let i = 0
    s = s.replace(head,(v,w) => {
      const keep = aligned ? written[i++] == v : unchanged.has(v)
      return keep || !w ? v : v.replace(w,cap(w))
    })
  }
  const vowel = /(?<![\p{L}́])[\p{L}́]*[аеёіоуыэюя]́? у(?!\p{L})/gu
  const kept = new Set(source.match(vowel))
  return s.replace(vowel,v => kept.has(v) ? v : v.slice(0,-1)+'ў')
}

// Resolve ambiguous signs and suffixes while the digits are still available.
function numericText(s) {
  s = s.replace(/(?<!\d)(\d+)-ці +(?=год(?:зь)?дз)/g,'$1-')
    .replace(/км\/гадзін[ау](?!\p{L})/giu,'км/г')
    .replace(/(\d) (л|кг|г|мл)\/(?=\d)/g,'$1 $2 на ')
    .replace(/(\d[.,]\d+) (секунд|хвілін|гадзін)(?!\p{L})/gu,'$1 $2ы')
    .replace(/(?<!\d)\d{1,3}(?: \d{3}(?!\d))+/g, w => w.replaceAll(' ',''))
    .replace(/([$€]) *(\d+(?:[.,]\d+)?(?: *[–—-] *\d+(?:[.,]\d+)?)?)( +(?:тыс|млн|млрд)\.?(?!\p{L}))?/giu,
      (_,currency,n,scale) => n+(scale ? scale+' ' : '')+currency)
    .replace(/(?<=\d) *- *(?=\d+ *=)/g,' мінус ')
    .replace(/(?<![\p{L}\d-]|\d |\d\))-(?=\d)/gu,' мінус ')
    .replace(/(\d +(?:тыс|млн|млрд)\.?) +(руб\.|км|кг|дол\.|BYN|USD|[$€])(?!\p{L})/giu,
      (_,v,k) => v+' '+noun(k.toLowerCase() == 'дол.' ? 'долар' : units[k.toLowerCase().replace('.','')],5))
    .replace(/(\d *× *\d+ *[ксмд]?м)\.$/giu,'$1')
    .replace(/(?<=\d) *× *(?=\d)(?!\d+ *=)/g,' на ')
    .replace(/(?<=\d) *\* *(?=\d)/g,' × ')
    .replace(/(?<=\d [а-яёіў]+)\/(?=\d)/giu,', ')
    .replace(/(?<![\p{L}\p{M}])і\/(або|ці)(?!\p{L})/gu,'і $1')
    .replace(/(byn|eur|usd|руб\.?|[$€])\/(кг|г|л|м|км|шт)(?:\.$)?(?!\p{L})/giu,
      (_,v,k) => v+' за '+(units[k.toLowerCase()] || 'штуку'))
  return time(calendar(references(s)))
    .replace(/(?<=\S) +\/ +(?=\S)/g,', ')
    .replace(/(?<!\d)(\d+)-(гадов|год(?:зь)?дз|годк|павярх|хвілінн|разов|дзённ|месячн|тыднёв|гадзінн|метров|кіламетров|працэнтн|мясцов|літров|тысячн|мільённ|кватэрн|пакаёв|бальн|старонкав|суткав|ярусн)/gu,
      (_,n,w) => compound(n,w))
    .replace(/(?<![\p{L}\p{M}])с\. *(?=\d)/giu, (v,i,s) => /^ *\d+ *[–—-]/.test(s.slice(i+v.length)) ? 'старонкі ' : 'старонка ')
    .replace(/(№ *\d+)([а-яёіў])(?!\p{L})/giu, (_,v,l) => v+' '+spell(l.toUpperCase()))
}

export function normalize(text, options) {
  let source, gender
  try { source = String(text ?? '') } catch { return '' }
  // Unbroken identifiers beyond the largest scale have no other numeric reading.
  if (/^\d{13,}$/.test(source)) return digits(source)
  try { gender = options?.gender } catch {}
  let s = source.replace(/<\/?(?:a|a_href|strong|em|b|i|span|CodeSwitching)\b[^<>]*>/gi,'')
    .replaceAll('&amp;','&')
    .replace(/(?<=\p{L})❗️?(?=\d|\p{L})/gu,'! ')
    // A name written twice, «Крысцін Экам (Christine Acham)», is said once.
    .replace(/((?:[А-ЯЁІЎ][\p{L}\p{M}ʼ'’-]+ ){2,3})\(((?:[A-Z][A-Za-z.'’-]+ ?){2,3})\)/gu,
      (all,ours,theirs) => ours.trim().split(' ').length == theirs.trim().split(' ').length ? ours.trim() : all)
    .replace(/([Љљ])у/g,(_,l) => l == 'Љ' ? 'Лю' : 'лю')
    .replace(/[ЉљЊњЋћЈј]/g,l => ({Љ:'Л',љ:'л',Њ:'Н',њ:'н',Ћ:'Ч',ћ:'ч',Ј:'Й',ј:'й'})[l])
    .replace(/\p{Script=Latin}/gu, l =>
      l.length == 1 && l.charCodeAt(0) < 128 ? l :
        ({ł:'l',Ł:'L',ß:'ss',æ:'ae',ø:'o'})[l] || l.normalize('NFD').replace(/\p{M}/gu,''))
    .replace(/[иИщЩъЪ]/g, l => ({и:'і',И:'І',щ:'шч',Щ:'Шч',ъ:'ʼ',Ъ:'ʼ'})[l])
    .replace(/[０-９]/g, l => l.charCodeAt(0)-65296)
    .replace(/(?<=[\p{L}\u0301])‘(?=\p{L})/gu,'ʼ')
    .replace(/(?<![\p{L}\p{M}])(г|вул|пр|пл|кв|д|праф|акад)\.(?=[А-ЯЁІЎ\d])/gu,'$1. ')
    .replace(/^[\t ]*[*•▪◦‣] +/gm,'').replace(/[\s\u00a0]+/gu,' ')
  // Resolve addresses before their punctuation, phones before digit grouping,
  // and dates before decimals. Keep case until initials and acronyms are read.
  s = addresses(s).replace(/(?<!\p{L})(?:[A-Z]\.){2,}/gu,v => v == 'N.R.M.' ? 'энэрэ́м' : spellEnglish(v.replaceAll('.','')))
    .replace(/[A-Z]{3,}(?=[а-яёіў])/gu,v => latin(v))
  s = mixed(s).replace(/(?<![\p{L}\p{M}-])([а-яёіў-]+)\.бел(?!\p{L})/giu,'$1 кропка бел')
  s = s.replace(/(?<![\p{L}\p{M}])the +(?=beatles(?!\p{L}))/giu,'')
    .replace(/(?<![\p{L}\p{M}])[HCNO]+\d[HCNO\d]*(?!\p{L})/gu,
      w => w.replace(/[HCNO]/g, l => ' '+({H:'аш',C:'цэ',N:'эн',O:'о'})[l]+' '))
    .replace(/(?<![\p{L}\p{M}])X(?=\d)/gu,'ікс ')
  s = s.replace(/(?<=[а-яёіў] )i(?= [а-яёіў])/gi,'і')
  s = quantities(numericText(catalogNumbers(phones(s))),gender)
  s = abbreviations(initials(s)).replace(/wi-fi|e-mail|[a-z]+/gi,readLatin)
  if (s == source.replace(/ +/g,' ') && !source.match(foreign) && !source.match(dash)) return source
  return finish(clean(s),source)
}
