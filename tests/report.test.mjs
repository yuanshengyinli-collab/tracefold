import test from 'node:test';
import assert from 'node:assert/strict';
import { compare } from '../src/analyze.mjs';
import { markdownReport } from '../src/report.mjs';

const filters = { before: '2.1.339', after: '2.1.346', role: 'main', model: 'private-model', matched: true };
const stats = { files: 2, lines: 4, invalid: 0, ignored: 1, duplicates: 1, noId: 0 };
function record(version, write) {
  return { version, model: filters.model, role: 'main', project: 1, session: 'secret-session',
    file: 'private.jsonl', line: 987645, time: 1796054400000, input: 50,
    write, read: 100 - write, short: write, long: 0, output: null };
}
const baseline = record(filters.before, 20);
const target = record(filters.after, 30);
function render(rows, overrides = {}, demo = false, lang = 'zh') {
  const options = { ...filters, ...overrides };
  return markdownReport(compare(rows, options), options, stats, demo, lang);
}

test('paired report uses aggregates and identifies synthetic samples in both languages', () => {
  const zh = render([baseline, target], {}, true);
  assert.match(zh, /合成示例/);
  assert.match(zh, /单个模型 · 主会话/);
  assert.match(zh, /平均缓存写入相对基准版变化 \+50%/);
  assert.match(zh, /\| CLI 版本 \| 2\.1\.339 \| 2\.1\.346 \|/);
  assert.match(zh, /\| 平均输出[^|]+\| — \| — \|/);
  const en = render([baseline, target], {}, true, 'en');
  assert.match(en, /Synthetic demo/);
  assert.match(en, /1\.25 ×/);
  assert.match(en, /P95 cache writes \| 20 \| 30/);
  assert.doesNotMatch(en, /\p{Script=Han}/u);
});

test('report ignores raw rows and rejects strings in numeric or version fields', () => {
  const res = compare([baseline, target], filters);
  res.first.write = res.last.shortShare = res.delta = 'secret';
  res.gapFilter = 'secret-gap-label';
  res.gapStats.target.filtered.unknown = {
    count: 'secret-session', totalWrite: 'private.jsonl', meanWrite: '1796054400000',
  };
  res.gapStats.target.analyzed['secret-bucket'] = {count: 111};
  const bad = { before: '2.1.339\n# secret', after: '2.1.346-secret', role: 'secret', model: 'secret' };
  const text = markdownReport(res, bad, { ...stats, files: 'secret', path: 'secret' }, false);
  assert.doesNotMatch(text, /secret|private|987645|1796054400000|2\.1\.33|2\.1\.34/);
  const en = markdownReport(res, bad, stats, false, 'en');
  assert.doesNotMatch(en, /secret|private|987645|1796054400000/);
  assert.doesNotMatch(render([baseline, target]), /secret|private|987645|1796054400000/);
});

test('single version has no baseline, delta or synthetic label for real data', () => {
  const text = render([target], { before: null, model: null, role: '' });
  assert.match(text, /全部模型 · 全部角色/);
  assert.match(text, /\| 平均缓存写入 \| 30 \|/);
  assert.doesNotMatch(text, /基准版|相对|合成示例|配对/);
});

test('missing, unmatched and zero-baseline samples never claim a relative difference', () => {
  const none = render([baseline, { ...target, project: 2 }]);
  assert.match(none, /没有符合条件的配对/);
  assert.match(none, /筛选后请求数 \| 1 \| 1/);
  assert.doesNotMatch(none, /平均缓存写入|%/);
  const empty = render([target], { matched: false });
  assert.match(empty, /缺少请求/);
  assert.match(empty, /平均缓存写入 \| — \| 30/);
  assert.doesNotMatch(empty, /相对基准版变化/);
  const zero = render([record(filters.before, 0), target]);
  assert.match(zero, /无法计算相对变化/);
  assert.doesNotMatch(zero, /Infinity|NaN|相对基准版变化/);
});

test('low coverage and unpaired samples carry distinct warnings', () => {
  const rows = [...Array(5).fill(baseline), target];
  assert.match(render(rows), /覆盖率低于 25%/);
  const raw = render(rows, { matched: false }, false, 'en');
  assert.match(raw, /Unpaired/);
  assert.match(raw, /Requests analyzed \| 5 \| 1/);
  assert.doesNotMatch(raw, /Matching covered/);
});
