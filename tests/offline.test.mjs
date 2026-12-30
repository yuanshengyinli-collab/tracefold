import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createParser } from '../src/parse.mjs';
import { sampleLog } from '../src/demo.mjs';
import { compare, groupsFor } from '../src/analyze.mjs';
import { markdownReport } from '../src/report.mjs';

test('demo runs through parser, analysis and anonymized report', () => {
  const parser = createParser();
  sampleLog().split('\n').forEach((line,i)=>parser.push(line,1,i+1,'example.jsonl'));
  const {rows,stats} = parser.finish();
  assert.equal(stats.hasExample,true);
  assert.ok(!stats.hasLocal);
  assert.equal(rows.length,200);
  const opts = {before:'2.1.337',after:'2.1.346',matched:true};
  const result = compare(rows,opts);
  assert.equal(result.first.write,7400);
  assert.equal(result.last.write,13700);
  assert.equal(result.last.count,100);
  assert.equal(groupsFor(result).length,10);
  assert.match(markdownReport(result,opts,stats,stats.hasExample),/合成示例/);
});

test('an import with both sample and unmarked usage is identifiable even before deduplication', () => {
  const parser=createParser(), line=sampleLog().split('\n')[0];
  parser.push(line,1,1,'sample.jsonl');
  const second = JSON.parse(line);
  delete second.traceFoldSample;
  parser.push(JSON.stringify(second),2,1,'session.jsonl');
  const {stats} = parser.finish();
  assert.ok(stats.hasExample && stats.hasLocal);
  assert.equal(stats.duplicates,1);
});

for (const file of ['TraceFold.html', 'TraceFold.en.html']) {
  test(file + ' has one self-contained script and matching CSP hash', () => {
    const html = readFileSync(new URL('../'+file,import.meta.url),'utf8').replace(/\r\n/g,'\n');
    const license = readFileSync(new URL('../LICENSE',import.meta.url),'utf8').replace(/\r\n/g,'\n').trimEnd();
    assert.ok(html.includes('<!--\n' + license + '\n-->'));
    const scripts = [...html.matchAll(/<script type="module">([\s\S]+?)<\/script>/g)];
    assert.equal(scripts.length,1);
    assert.ok(html.includes('sha256-'+createHash('sha256').update(scripts[0][1]).digest('base64')));
    assert.match(html,/connect-src 'none'/);
    assert.doesNotMatch(html,/<script [^>]*src=|<link[^>]+stylesheet|^\s*import\s/gm);
  });
}
