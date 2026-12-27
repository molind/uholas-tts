// Initialize once, before importing belg2p.mjs (a static import would run first).
// const sounds = await createSounds({ resources, patch, load: () => import('./belg2p.mjs') });
// sounds('Адзі́н гу́зік на саро́чцы.');
export async function createSounds({ resources, patch, load }) {
  const path = '/org/alex73/fanetyka/impl/prystauki.txt';
  // Store the notation inline. E.g. над/зем means надзем=над/.
  const lines = patch.prefixes.split(' ').map(entry => {
    const key = entry.replace(/[/|]/g, '');
    const end = Math.max(entry.lastIndexOf('/'), entry.lastIndexOf('|')) + 1;
    return key + '=' + entry.slice(0, end);
  });
  globalThis.belg2pResources = { ...resources, [path]: lines.join('\n') + '\n' + resources[path] };

  const plain = word => word.toLowerCase().replaceAll('\u0301', '');
  const lookup = fn => new Proxy({}, { get: (_, word) => fn(plain(word)) });
  const initial = new RegExp('^(?:' + patch.initial.split(' ').join('|') + ')');
  const exceptions = new Set(patch.exceptions.split(' '));
  globalThis.belg2pGrammar = {
    zmienyFanietyki: lookup(w => initial.test(w) ? '^і' : null),
    // Membership in ka triggers assimilation in the singular forms of -ка.
    ka: lookup(w => /[чжш]ц[ыэ]$/.test(w) && !w.includes('-') && !exceptions.has(w.slice(0, -2)) ? '' : null),
  };
  const { phonemizeIPA } = await load();

  // Match each г independently, even when two contexts overlap.
  const stop = new RegExp(patch.roots.split(' ').map(root => {
    const [left, right] = root.split('ґ');
    return '(?<=' + left + ')г(?=' + right + ')';
  }).join('|'), 'g');

  function spell(word) {
    if (!/[гГ]/.test(word)) return word;
    const flat = plain(word).replace(/^ў/, 'у');
    const marked = flat.replace(stop, 'ґ');
    if (flat === marked) return word;
    let i = 0;
    return word.replace(/[^\u0301]/gu, c => {
      if (marked[i++] !== 'ґ' || !/[гГ]/.test(c)) return c;
      return c === 'Г' ? 'Ґ' : 'ґ';
    });
  }

  return text => phonemizeIPA(text.replace(/(?<=[а-яёўіґ\u0301])['’‘](?=[а-яёўіґ])/giu, 'ʼ')
    .replaceAll("'", '"').replace(/[а-яёіўґ\u0301]+(?:[ʼ-][а-яёіўґ\u0301]+)*/giu, spell));
}
