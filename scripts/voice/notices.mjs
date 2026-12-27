// Both distributions show exactly the same credits, including the project's own licence.
import { existsSync, readFileSync } from 'node:fs';

const root = new URL('../../', import.meta.url);
const license = existsSync(new URL('release/LICENSE', root)) ? 'release/LICENSE' : 'LICENSE';
const files = [
  'web/voice/NOTICE.md', license, 'web/language/NOTICE.md',
  'web/compact/LICENSE-TinyVoca', 'web/compact/LICENSE-SmallBE', 'web/language/LICENSE',
  'web/language/LICENSE-BelG2P.md', 'web/language/LICENSE-BelVoice.md', 'web/language/COPYING.GPLv3',
];
export const notices = files.map(file => readFileSync(new URL(file, root), 'utf8')).join('\n\n');
