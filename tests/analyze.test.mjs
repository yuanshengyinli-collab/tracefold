import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addGaps, compare, contextSize, groupsFor, matchRows, percentChange,
  recommendation, spikes, summarize, versionsOf,
} from '../src/analyze.mjs';
import { createParser } from '../src/parse.mjs';

const A = '2.1.9', B = '2.1.10';
const options = { before: A, after: B, matched: true };
// Keep the input context fixed by default, independent of the write outcome.
function row(line, version = A, { context = 1000, write = 10, read = 400, ...rest } = {}) {
  return {
    line, file: 1, project: 1, session: 1, time: line * 1000,
    version, model: 'opus', role: 'main',
    input: context - read - write, read, write, output: 150, short: null, long: null,
    ...rest,
  };
}
const lines = rows => rows.map(r => r.line);
const many = (n, version, props) => Array.from({ length: n }, (_, i) =>
  row(i + (version === A ? 1 : 101), version, props));

test('context excludes output, missing input stays unknown, versions sort numerically', () => {
  assert.equal(contextSize(row(1, A, { input: 0, output: 50000 })), 410);
  assert.equal(contextSize(row(2, A, { input: null })), null);
  assert.deepEqual(versionsOf([row(1, B), row(2, A), row(3, B)]), [A, B]);
});

test('match within project, model and role, including independent subagent pairs', () => {
  const a = [row(1), row(2, A, { role: 'sub', context: 1500 })];
  const b = [
    row(3, B, { project: 2 }), row(4, B, { model: 'sonnet' }),
    row(5, B, { role: 'sub' }), row(6, B, { role: 'sub', context: 1500 }),
    row(7, B, { session: 99 }),
  ];
  assert.deepEqual(matchRows(a, b).map(lines), [[1, 2], [7, 6]]);
  for (const missing of [{ project: 0 }, { model: '' }, { input: null }]) {
    assert.deepEqual(matchRows([row(1, A, missing)], [row(2, B, missing)]), [[], []]);
  }
});

test('maximum context ratio 1.25 is inclusive in both directions', () => {
  for (const [u, v, n] of [[1000, 1250, 1], [1000, 1251, 0], [0, 0, 1], [0, 1, 0]]) {
    const a = row(1, A, { context: u, read: 0, write: 0 });
    const b = row(2, B, { context: v, read: 0, write: 0 });
    for (const [x, y] of [[a, b], [b, a]]) {
      const [left, right] = matchRows([x], [y]);
      assert.equal(left.length, n);
      assert.equal(right.length, n);
    }
  }
});

test('pairs are one-to-one, ordered by context, and never chosen by similar write volume', () => {
  const a = [row(3, A, { context: 2100 }), row(2), row(1, A, { write: 500 })];
  const b = [row(6, B, { context: 2000 }), row(4, B), row(5, B, { context: 1500 })];
  const result = compare([...a, ...b], options);
  assert.deepEqual([lines(result.a), lines(result.b)], [[1, 3], [4, 6]]);
  assert.deepEqual([result.rawA, result.rawB], [3, 3]);
  assert.deepEqual(lines(a), [3, 2, 1]);
  assert.deepEqual(lines(b), [6, 4, 5]);
});

test('stream fragments and copied files do not inflate analyses or matched counts', () => {
  const parser = createParser();
  for (const [file, line, version, id, output] of [
    [1, 1, A, 'old', 2], [1, 2, A, 'old', 50], [2, 1, A, 'old', 2],
    [3, 1, B, 'new1', 11], [3, 2, B, 'new2', 21],
  ]) {
    parser.push(JSON.stringify({
      type: 'assistant', version, cwd: '/demo', requestId: 'req-' + id,
      message: { id, model: 'opus', usage: {
        input_tokens: 100, output_tokens: output, cache_read_input_tokens: 200,
        cache_creation_input_tokens: 30,
      } },
    }), file, line, 'demo.jsonl');
  }
  const { rows, stats } = parser.finish();
  const result = compare(rows, options);
  assert.equal(stats.duplicates, 2);
  assert.deepEqual([result.rawA, result.rawB, result.a.length, result.b.length], [1, 2, 1, 1]);
  assert.equal(result.first.output, 50);
  assert.equal(result.first.totalWrite, 30);
});

test('reversing versions preserves the same pair set even across tied strata', () => {
  const rows = [
    row(1), row(2, A, { project: 2 }), row(3, A, { context: 5000 }),
    row(4, B, { project: 2 }), row(5, B), row(6, B, { context: 3000 }),
  ];
  const old = compare(rows, options), swapped = compare(rows, { before: B, after: A, matched: true });
  function identities(left, right) {
    return left.map((r, i) => [r.line, right[i].line]).sort(([x], [y]) => x - y);
  }
  assert.deepEqual(identities(old.a, old.b), [[1, 5], [2, 4]]);
  assert.deepEqual(identities(swapped.b, swapped.a), identities(old.a, old.b));
  assert.deepEqual(old.first, swapped.last);
  assert.deepEqual(old.last, swapped.first);
});

test('small cohorts match as many distinct requests as exhaustive assignment allows', () => {
  // Reference search tries every feasible pairing, independent of the two-pointer algorithm.
  function optimum(left, right) {
    if (!left.length || !right.length) return 0;
    const [first, ...rest] = left;
    let n = optimum(rest, right);
    right.forEach((other, i) => {
      const a = contextSize(first), b = contextSize(other);
      if (4 * Math.max(a, b) <= 5 * Math.min(a, b)) {
        n = Math.max(n, 1 + optimum(rest, right.filter((_, j) => j !== i)));
      }
    });
    return n;
  }
  const subset = (mask, version) => [1251, 800, 1000, 1250, 1000]
    .map((context, i) => row(i + 1, version, { context }))
    .filter((_, i) => mask & (1 << i));
  for (let i = 0; i < 32; i++) for (let j = 0; j < 32; j++) {
    const a = subset(i, A), b = subset(j, B);
    const [left, right] = matchRows(a, b);
    assert.equal(left.length, optimum(a, b));
    assert.equal(new Set(left).size, left.length);
    assert.equal(new Set(right).size, left.length);
    assert.deepEqual(matchRows(b, a).map(lines), [lines(right), lines(left)]);
  }
});

test('model and role filters apply before raw counts, pairing and delta', () => {
  const rows = [row(1), row(2, B), row(3, A, { role: 'sub' }), row(4, B, { role: 'sub' }),
    row(5, A, { role: 'sub', model: 'sonnet', write: 20 }),
    row(6, B, { role: 'sub', model: 'sonnet', write: 30 }),
    row(7, B, { role: 'sub', model: 'sonnet', project: 9 }),
    row(8, '2.2.0', { role: 'sub', model: 'sonnet' })];
  const result = compare(rows, { ...options, role: 'sub', model: 'sonnet' });
  assert.deepEqual([result.rawA, result.rawB], [1, 2]);
  assert.deepEqual([lines(result.a), lines(result.b)], [[5], [6]]);
  assert.equal(result.delta, 50);
  assert.equal(percentChange(30, 20).toFixed(2), '-33.33');
  assert.equal(percentChange(0, 20), null);
  assert.equal(percentChange(10, null), null);
  assert.equal(percentChange(10, 0), -100);
});

test('incompatible cohorts do not fabricate a change or chart, raw mode retains samples', () => {
  const rows = [row(1), row(2, B, { project: 2, write: 20 })];
  const unmatched = compare(rows, options);
  assert.deepEqual([unmatched.first.count, unmatched.last.count, unmatched.delta], [0, 0, null]);
  assert.deepEqual(groupsFor(unmatched), []);
  assert.match(recommendation(unmatched), /没有符合条件的配对/);
  const raw = compare(rows, { ...options, matched: false });
  assert.deepEqual([raw.first.count, raw.last.count, raw.delta], [1, 1, 100]);
  assert.match(recommendation(raw), /原始样本/);
  const empty = compare(rows, { ...options, model: 'missing' });
  assert.match(recommendation(empty), /缺少请求/);
  assert.equal(empty.last.p95, null);
});

test('single-version mode reports one side only, without inventing a baseline', () => {
  const result = compare([row(1, B, { context: 2000 }), row(2, B, { write: 99 })],
    { ...options, before: null });
  assert.equal(result.single, true);
  assert.equal(result.pair, false);
  assert.equal(result.delta, null);
  assert.deepEqual(groupsFor(result), [
    { left: null, right: { write: 99, n: 1 } }, { left: null, right: { write: 10, n: 1 } },
  ]);
  assert.match(recommendation(result), /一个版本/);
});

test('TTL shares use known writes only and coverage is token-weighted', () => {
  const stats = summarize([
    row(1, A, { write: 50, read: 100, short: 10, long: 40, output: null }),
    row(2, A, { write: 150, read: 0, short: 150, long: 0, input: null }),
    row(3, A, { write: 300, read: 400, short: 0, long: null }),
  ]);
  assert.equal(stats.shortShare, 80);
  assert.equal(stats.coverage, 40);
  assert.equal(stats.readShare, 50);
  assert.equal(stats.totalWrite, 500);
  assert.deepEqual([stats.inputs, stats.outputs, stats.input, stats.output], [2, 2, 575, 150]);
  const missing = summarize([row(4)]);
  assert.deepEqual([missing.coverage, missing.shortShare], [0, null]);
  const zero = summarize([row(5, B, { read: 0, write: 0, short: 0, long: 0 })]);
  assert.deepEqual([zero.coverage, zero.shortShare, zero.readShare], [null, null, null]);
});

test('p95 uses nearest rank and does not mutate input order', () => {
  const rows = Array.from({ length: 20 }, (_, i) => row(i, A, { write: 20 - i }));
  assert.equal(summarize(rows).p95, 19);
  assert.equal(rows[0].write, 20);
});

test('at most ten chart groups, preserving pair positions and all requests on reversal', () => {
  const rows = Array.from({ length: 23 }, (_, i) => [
    row(i + 1, A, { context: 1000 + i, write: i }),
    row(i + 41, B, { context: 1010 + i, write: 2 * i }),
  ]).flat().reverse();
  const forward = groupsFor(compare(rows, options));
  const reverse = groupsFor(compare(rows, { ...options, before: B, after: A }));
  assert.equal(forward.length, 10);
  assert.equal(forward.reduce((n, group) => n + group.left.n, 0), 23);
  assert.deepEqual(forward[0], { left: { n: 2, write: 0.5 }, right: { n: 2, write: 1 } });
  for (const [i, { left, right }] of forward.entries()) {
    assert.equal(left.n, right.n);
    assert.equal(left.write * 2, right.write);
    assert.deepEqual(reverse[i], { left: right, right: left });
  }
});

test('raw chart groups partition each side independently without dropping the longer tail', () => {
  const result = compare([...many(2, A), ...many(5, B)], { ...options, matched: false });
  assert.deepEqual(groupsFor(result).map(g => [g.left.n, g.right.n]), [[1, 2], [1, 3]]);
});

test('unknown context sizes do not enter the highest chart bin or change table coverage', () => {
  const result = compare([row(1), row(2, B), row(3, B, {input:null,write:500})], {...options, matched:false});
  assert.equal(result.last.count, 2);
  assert.equal(result.last.inputs, 1);
  assert.deepEqual(groupsFor(result)[0].right, {n:1,write:10});
});

test('ties between strata keep chart points in the same order after swapping', () => {
  const data = [row(1),row(2,A,{project:2,write:30}),row(3,B,{project:2,write:20}),row(4,B)];
  const reverse = groupsFor(compare(data,{before:B,after:A,matched:true}));
  assert.deepEqual(groupsFor(compare(data,options)),reverse.map(g=>({left:g.right,right:g.left})));
});

test('advice accounts for sample size, matched coverage, zero baseline and unknown TTL', () => {
  const assess = rows => recommendation(compare(rows, options));
  assert.match(assess([...many(9, A), ...many(9, B)]), /不足 10 对/);
  assert.match(assess([...many(41, A), ...many(10, B)]), /覆盖率偏低/);
  assert.match(assess([...many(10, A, { write: 0 }), ...many(10, B)]), /为零/);
  const rows = [...many(10, A, { short: 0, long: 10 }), ...many(10, B, { write: 20, short: 10, long: 10 })];
  assert.match(assess(rows), /短时写入/);
  rows[10].short = rows[11].short = null;
  assert.doesNotMatch(assess(rows), /短时写入/);
});

test('gaps use the entire source stream but isolate project, session and role', () => {
  const rows = [
    row(4, B, { time: 303000, write: 99 }),
    row(1, B, { time: 1000 }), row(2, B, { time: 2000, model: 'sonnet' }),
    row(3, B, { time: 302000, role: 'sub' }), row(5, B, { time: 302000, session: 2 }),
    row(6, B, { time: 302000, project: 2 }), row(7, B, { time: null }),
  ];
  addGaps(rows);
  assert.deepEqual(rows.map(r => r.gapMs), [301_000, null, 1000, null, null, null, null]);
  const result = compare(rows, { before: null, after: B, model: 'opus', role: 'main' });
  assert.equal(spikes(result)[0].gapMs, 301_000);
});

test('spikes rank only the selected comparison side and do not reorder it', () => {
  const newer = Array.from({ length: 14 }, (_, i) => row(101 + i, B, { write: i }));
  const result = compare([...many(14, A, { write: 300 }), ...newer], options);
  const order = lines(result.b);
  assert.deepEqual(lines(spikes(result)), Array.from({ length: 12 }, (_, i) => 114 - i));
  assert.deepEqual(lines(result.b), order);
});
