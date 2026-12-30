import test from 'node:test';
import assert from 'node:assert/strict';
import { addGaps, compare, gapGroup, groupsFor, recommendation, spikes } from '../src/analyze.mjs';
import { createParser } from '../src/parse.mjs';
import { markdownReport } from '../src/report.mjs';
import { beforeVersion, afterVersion, firstTime, requestGapFixture, usageRecord } from './fixtures/request-gaps.mjs';

const options = {before: beforeVersion, after: afterVersion, matched: true};
const minute = 60_000;
const gapKeys = rows => rows.map(row => gapGroup(row.gapMs));

function importRequests(fragments, paths) {
  const parser = createParser();
  fragments.forEach((rows, file) => rows.forEach((row, line) => {
    parser.push(JSON.stringify(row), file + 1, line + 1, paths?.[file] ?? 'sample-private-log.jsonl');
  }));
  const parsed = parser.finish();
  addGaps(parsed.rows, parsed.otherOccurrences);
  return parsed;
}

test('elapsed milliseconds preserve both cutoffs before, at and after the boundary', () => {
  const intervals = [0, 5 * minute - 1, 5 * minute, 5 * minute + 1, 60 * minute - 1, 60 * minute, 60 * minute + 1];
  let time = firstTime;
  const stream = [usageRecord('first', time, 10)];
  intervals.forEach((elapsed, i) => {
    time += elapsed;
    stream.push(usageRecord(i, time, 20));
  });
  const {rows} = importRequests([stream]);
  assert.deepEqual(rows.map(r => r.gapMs), [null, ...intervals]);
  assert.deepEqual(gapKeys(rows), ['unknown', 'under5', 'under5', '5to60', '5to60', '5to60', '60plus', '60plus']);
});

test('missing times, backwards timestamps and fragment starts are unknown', () => {
  const stream = [0, null, 10_000, 9000, 16_000].map((elapsed, i) =>
    usageRecord(i, elapsed == null ? null : firstTime + elapsed, 20));
  const nextFragment = [usageRecord('next-file', firstTime + 19_000, 20),
    usageRecord('next-in-file', firstTime + 21_000, 20)];
  const {rows} = importRequests([stream, nextFragment]);
  assert.deepEqual(rows.map(r => r.gapMs), [null, null, null, null, 7000, null, 2000]);
  // The order in which the deduplication map emits records does not determine adjacency.
  assert.deepEqual(addGaps(rows.slice().reverse()).map(r => r.gapMs), [2000, null, 7000, null, null, null, null]);
});

test('gaps use complete streams across version and model changes, with separate sessions and agents', () => {
  const start = usageRecord('main', firstTime, 20);
  const stream = [
    start,
    usageRecord('agent-a', firstTime + minute, 30, {agentId: 'private-agent-a'}),
    usageRecord('switched', firstTime + 5 * minute, 80, {version: afterVersion}),
    usageRecord('agent-b', firstTime + 6 * minute, 40, {agentId: 'private-agent-b'}),
    usageRecord('agent-a-next', firstTime + 7 * minute, 60, {agentId: 'private-agent-a', version: afterVersion}),
    usageRecord('session-2', firstTime + 8 * minute, 10, {sessionId: 'other-session'}),
    usageRecord('project-2', firstTime + 9 * minute, 10, {cwd: '/other-project'}),
    usageRecord('unknown-agent', firstTime + 10 * minute, 40, {isSidechain: true}),
    usageRecord('other-unknown-agent', firstTime + 11 * minute, 50, {isSidechain: true}),
    usageRecord('unknown-project', firstTime + 12 * minute, 50, {cwd: undefined}),
  ];
  stream[2].message.model = 'test-sonnet';
  const {rows} = importRequests([stream]);
  const original = [null, null, 300_000, null, 360_000, null, null, null, null, null];
  assert.deepEqual(rows.map(r => r.gapMs), original);

  // The immediately preceding version/model is outside the filter. The gap stays the same.
  const single = compare(rows, {before: null, after: afterVersion, model: 'test-sonnet', role: 'main',
    gapFilter: '5to60', matched: true, matchGaps: true});
  assert.equal(single.single, true);
  assert.equal(single.gapMatched, false);
  assert.deepEqual(single.b.map(r => r.gapMs), [300_000]);
  assert.equal(single.last.write, 80);
  const subagents = compare(rows, {...options, matched: false, role: 'sub', gapFilter: '5to60'});
  assert.deepEqual(spikes(subagents).map(r => r.gapMs), [360_000]);
  assert.equal(subagents.rawA, 0);
  assert.deepEqual(rows.map(r => r.gapMs), original);
});

test('duplicate logs are collapsed before measuring a source stream', () => {
  const [old, latest] = requestGapFixture();
  const only = importRequests([old, latest]);
  const copied = importRequests([old, latest, latest, old]);
  assert.equal(copied.stats.duplicates, 12);
  assert.deepEqual(copied.rows, only.rows);
  assert.equal(only.rows.length, 12);
  assert.deepEqual(gapKeys(only.rows.slice(0, 6)), ['unknown', 'under5', 'under5', '5to60', '5to60', '60plus']);
});

test('an overlapping excerpt cannot erase the preceding response in the full file', () => {
  const full = [usageRecord('earlier', firstTime, 10),
    usageRecord('shared', firstTime + 59 * minute, 20),
    usageRecord('later', firstTime + 63 * minute, 30)];
  const excerpt = [structuredClone(full[1])];
  // Cover exact copies and a separate fragment winning the usage deduplication.
  for (const output of [25, 90]) {
    excerpt[0].message.usage.output_tokens = output;
    for (const files of [[full, excerpt], [excerpt, full]]) {
      const {rows, stats} = importRequests(files);
      assert.equal(stats.duplicates, 1);
      assert.equal(rows.length, 3);
      const later = rows.find(row => row.write === 30);
      assert.equal(later.gapMs, 4 * minute);
      assert.equal(gapGroup(later.gapMs), 'under5');
      const shared = rows.find(row => row.write === 20);
      const keptExcerpt = files[shared.file - 1] === excerpt;
      assert.equal(shared.gapMs, keptExcerpt ? null : 59 * minute);
    }
  }
});

test('joining duplicate identities preserves the timing references in both original files', () => {
  const a = usageRecord('shared', firstTime, 20);
  const b = structuredClone(a);
  b.message.id = undefined;
  b.message.usage.output_tokens = 99;
  b.requestId = 'sample-shared-request';
  const bridge = {...a, requestId: b.requestId};
  const first = [a, usageRecord('a-next', firstTime + 5 * minute, 40)];
  const second = [b, usageRecord('b-next', firstTime + 60 * minute, 50)];
  const {rows, stats} = importRequests([first, second, [bridge]]);
  assert.equal(stats.duplicates, 2);
  assert.equal(rows.length, 3);
  assert.equal(rows.find(row => row.write === 40).gapMs, 5 * minute);
  assert.equal(rows.find(row => row.write === 50).gapMs, 60 * minute);
  assert.equal(rows.find(row => row.write === 20).gapMs, null);
});

test('responses without a session identity stay unknown without dropping their usage', () => {
  const mixedFile = [
    usageRecord('identified', firstTime, 20),
    usageRecord('unidentified-1', firstTime + minute, 60, {sessionId: undefined}),
    usageRecord('unidentified-2', firstTime + 2 * minute, 90, {sessionId: undefined}),
  ];
  const {rows} = importRequests([mixedFile]);
  assert.deepEqual(gapKeys(rows), ['unknown', 'unknown', 'unknown']);
  const res = compare(rows, {before: null, after: beforeVersion, gapFilter: 'unknown'});
  assert.equal(res.last.count, 3);
  assert.equal(res.last.totalWrite, 170);
});

test('gap matching controls long-pause mix without changing the default comparison', () => {
  const {rows} = importRequests(requestGapFixture());
  const legacy = compare(rows, options);
  const defaults = compare(rows, {...options, gapFilter: 'all', matchGaps: false});
  assert.deepEqual(defaults, legacy);
  assert.deepEqual([legacy.rawA, legacy.rawB, legacy.a.length, legacy.b.length], [6, 6, 6, 6]);
  assert.equal(legacy.first.totalWrite, 1600);
  assert.equal(legacy.last.totalWrite, 2250);
  assert.equal(legacy.delta.toFixed(3), '40.625');
  assert.notDeepEqual(gapKeys(legacy.a), gapKeys(legacy.b));

  const matched = compare(rows, {...options, matchGaps: true});
  assert.equal(matched.gapMatched, true);
  assert.equal(matched.a.length, 5);
  assert.deepEqual(gapKeys(matched.a), gapKeys(matched.b));
  assert.deepEqual(matched.gapStats.baseline.filtered['5to60'], {count: 2, totalWrite: 500, meanWrite: 250});
  assert.deepEqual(matched.gapStats.baseline.analyzed['5to60'], {count: 1, totalWrite: 250, meanWrite: 250});
  assert.deepEqual(matched.gapStats.target.filtered['60plus'], {count: 2, totalWrite: 1800, meanWrite: 900});
  assert.deepEqual(matched.gapStats.target.analyzed['60plus'], {count: 1, totalWrite: 900, meanWrite: 900});
  assert.deepEqual(matched.gapStats.target.analyzed.unknown, {count: 1, totalWrite: 40, meanWrite: 40});
  assert.equal(matched.delta, 0);
  assert.equal(groupsFor(matched).length, 5);
  assert.equal(spikes(matched).length, 5);

  const short = compare(rows, {...options, matchGaps: true, gapFilter: 'under5'});
  assert.deepEqual([short.first.write, short.last.write, short.b.length], [80, 80, 2]);
  assert.ok(spikes(short).every(r => gapGroup(r.gapMs) === 'under5'));
  assert.match(recommendation(short), /不足 10 对/);
  const otherWay = compare(rows, {...options, before: afterVersion, after: beforeVersion, matchGaps: true});
  assert.deepEqual(otherWay.a, matched.b);
  assert.deepEqual(otherWay.b, matched.a);
  assert.deepEqual(compare(rows, options), legacy);
});

test('an explicit response gap filter still applies without pairing and exposes small or empty samples', () => {
  const {rows} = importRequests(requestGapFixture());
  const unpaired = compare(rows, {...options, matched: false, matchGaps: true, gapFilter: '60plus'});
  assert.equal(unpaired.gapMatched, false);
  assert.deepEqual([unpaired.a.length, unpaired.b.length], [1, 2]);
  assert.deepEqual(gapKeys(spikes(unpaired)), ['60plus', '60plus']);
  assert.deepEqual(unpaired.gapStats.target.filtered, unpaired.gapStats.target.analyzed);
  assert.match(recommendation(unpaired), /不足 10 条/);
  const empty = compare(rows, {...options, gapFilter: 'unknown', model: 'other-model'});
  assert.match(recommendation(empty), /缺少请求/);
  assert.equal(empty.delta, null);
  assert.deepEqual(groupsFor(empty), []);
  const noPairs = compare(rows.filter(r => r.version === beforeVersion ? r.gapMs < 5 * minute && r.gapMs != null
    : r.gapMs >= 60 * minute), {...options, matchGaps: true});
  assert.deepEqual([noPairs.rawA, noPairs.rawB, noPairs.a.length, noPairs.b.length], [2, 2, 0, 0]);
  assert.match(recommendation(noPairs), /关闭按时间间隔匹配/);
});

test('reports include the gap filter and only aggregate counts, totals and averages in both languages', () => {
  const {rows, stats} = importRequests(requestGapFixture());
  const filters = {...options, model: 'test-opus', gapFilter: '60plus', matchGaps: true};
  const result = compare(rows, filters);
  const en = markdownReport(result, filters, stats, false, 'en');
  const zh = markdownReport(result, filters, stats, false, 'zh');
  assert.match(en, /Gap filter · 60 min or more/);
  assert.match(en, /Match by response gap · On/);
  assert.match(en, /\| 2\.1\.346 \| 60 min or more \| 2 → 1 \| 1,800 → 900 \| 900 → 900 \|/);
  assert.match(en, /\| 2\.1\.339 \| Under 5 min \| 0 → 0 \| 0 → 0 \| — → — \|/);
  assert.match(zh, /间隔筛选 · 60 分钟及以上/);
  assert.match(zh, /按时间间隔匹配 · 开启/);
  assert.match(zh, /\| 2\.1\.346 \| 60 分钟及以上 \| 2 → 1 \| 1,800 → 900 \| 900 → 900 \|/);
  for (const report of [en, zh]) {
    assert.doesNotMatch(report, /test-opus|private|sample-private-log|3600001|09:13:27|2026-12-01/);
  }

  const single = {...filters, before: null, gapFilter: 'under5'};
  const justTarget = markdownReport(compare(rows, single), single, stats, false, 'en');
  assert.match(justTarget, /Gap filter · Under 5 min/);
  assert.match(justTarget, /Match by response gap · Off/);
  assert.match(justTarget, /\| 2\.1\.346 \| Under 5 min \| 2 \| 160 \| 80 \|/);
  assert.doesNotMatch(justTarget, /2\.1\.339|→/);

  const unpaired = {...filters, matched: false, gapFilter: 'sample-private-gap'};
  const ignoredOption = markdownReport(compare(rows, unpaired), unpaired, stats, false, 'zh');
  assert.match(ignoredOption, /间隔筛选 · 全部间隔/);
  assert.match(ignoredOption, /按时间间隔匹配 · 关闭/);
  assert.doesNotMatch(ignoredOption, /sample-private-gap|→/);
});
