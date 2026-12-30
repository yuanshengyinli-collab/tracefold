import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { localize } from './src/english.mjs';

// Single-file build, deliberately limited to this project's named exports and one-line imports.
const read = path => readFileSync(new URL(path, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const license = '<!--\n' + read('./LICENSE').trimEnd() + '\n-->';

function build(filename, translate) {
  const source = name => translate(name, read('./src/' + name));
  const js = ['parse', 'analyze', 'demo', 'report', 'chart', 'view', 'main']
    .map(name => source(name + '.mjs').replace(/^import .+;$/gm, '').replace(/^export /gm, ''))
    .join('\n');
  if (/<\/script/i.test(js)) throw Error('Embedded script must not contain closing script tags');
  const hash = createHash('sha256').update(js).digest('base64');
  const html = source('index.html')
    .replace('<!-- LICENSE -->', () => license)
    .replace('__HASH__', hash)
    .replace('/* CSS */', () => source('style.css'))
    .replace('/* JS */', () => js);
  writeFileSync(new URL(filename, import.meta.url), html);
  console.log('Built ' + filename + ' · ' + Buffer.byteLength(html) + ' bytes');
}
build('TraceFold.html', (_, text) => text);
build('TraceFold.en.html', localize);
