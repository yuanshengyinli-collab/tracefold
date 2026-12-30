import test from 'node:test';
import assert from 'node:assert/strict';
import { createParser } from '../src/parse.mjs';

const data = (overrides = {}, usage = {}, message = {}) => JSON.stringify({
  type: 'assistant', sessionId: 'session-PRIVATE', version: 'v2.1.102',
  timestamp: '2026-12-01T12:15:23.400+08:00',
  message: {
    role: 'assistant', model: 'claude-opus-4-6[1m]', content: [{ text: 'PRIVATE' }],
    usage: { cache_read_input_tokens: 3000, cache_creation_input_tokens: 120, ...usage },
    ...message
  },
  ...overrides
});
function parse(lines) {
  const parser = createParser();
  lines.forEach((line, i) => parser.push(line, 1, i + 1, 'PRIVATE.jsonl'));
  const result = parser.finish();
  const { stats, rows } = result;
  assert.equal(stats.lines, rows.length + stats.invalid + stats.ignored + stats.duplicates);
  return result;
}
const ttl = (a, b) => ({
  cache_creation: { ephemeral_5m_input_tokens: a, ephemeral_1h_input_tokens: b }
});

test('accepts BOM, CRLF, offset timestamps and exposes only the row contract', () => {
  const result = parse(['\uFEFF' + data({ cwd: '/PRIVATE', requestId: 'req-PRIVATE' },
    { input_tokens: 10, output_tokens: 59, ...ttl(20, 100) }, { id: 'msg-PRIVATE' }) + '\r']);
  assert.deepEqual(result.rows, [{
    file: 1, line: 1, version: '2.1.102', model: 'claude-opus-4-6[1m]', role: 'main',
    project: 1, session: 1, time: Date.UTC(2026, 11, 1, 4, 15, 23, 400),
    input: 10, output: 59, read: 3000, write: 120, short: 20, long: 100
  }]);
  assert.doesNotMatch(JSON.stringify(result), /PRIVATE/);
});

test('distinguishes corruption, unrelated lines, synthetic responses and missing usage', () => {
  const { stats, rows } = parse([
    ' ', '{"type":"user"}', data({ type: 'progress' }), data({ isApiErrorMessage: true }),
    data({ isSynthetic: true }), data({}, {}, { model: '<synthetic>' }),
    data({}, {}, { usage: undefined }), data({}, {}, { role: 'user' }),
    '{', 'null', '[]', data({ message: false }), data({}, {}, { usage: [] }),
    data()
  ]);
  assert.equal(stats.invalid, 5);
  assert.equal(stats.ignored, 8);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].line, 14);
});

test('requires both cache totals, accepting complete TTL splits and explicit zeroes', () => {
  const { rows, stats } = parse([
    data({}, { cache_read_input_tokens: null }),
    data({}, { cache_creation_input_tokens: undefined, ...ttl(11) }),
    data({}, { cache_creation_input_tokens: null, ...ttl(20, 7) }),
    data({}, { cache_read_input_tokens: 0, cache_creation_input_tokens: 0 }),
    data({}, { ...ttl(0) })
  ]);
  assert.equal(stats.invalid, 2);
  assert.equal(stats.incomplete, 2);
  assert.deepEqual(rows.map(r => [r.read, r.write, r.short, r.long, r.input, r.output]), [
    [3000, 27, 20, 7, null, null], [0, 0, null, null, null, null], [3000, 120, 0, null, null, null]
  ]);
});

test('preserves explicit totals and drops contradictory TTL details', () => {
  const { rows, stats } = parse([data({}, ttl(30, 20)), data({}, ttl(121)), data({}, ttl(100, 20))]);
  assert.equal(stats.ttlMismatch, 2);
  assert.deepEqual(rows.map(r => [r.write, r.short, r.long]), [[120, null, null], [120, null, null], [120, 100, 20]]);
});

test('rejects malformed, fractional, negative and unsafe counts without coercion', () => {
  const lines = [
    { input_tokens: '1' }, { output_tokens: -1 }, { cache_read_input_tokens: true },
    { cache_creation_input_tokens: 0.5 }, { cache_creation_input_tokens: {} },
    { cache_read_input_tokens: Number.MAX_SAFE_INTEGER }, ttl(-1, 121),
    ttl([], 120), { cache_creation: 'invalid' }
  ].map(u => data({}, u));
  const { stats } = parse(lines);
  assert.equal(stats.invalid, lines.length);
});

test('keeps the most complete streaming fragment across files regardless of order', () => {
  const parser = createParser();
  const fragment = output_tokens => data({ requestId: 'request' }, { output_tokens }, { id: 'message' });
  parser.push(fragment(2), 1, 1, 'first.jsonl');
  parser.push(fragment(991), 1, 2, 'first.jsonl');
  parser.push(fragment(2), 2, 1, 'copy.jsonl');
  const { rows, stats } = parser.finish();
  assert.equal(stats.files, 2);
  assert.equal(stats.duplicates, 2);
  assert.deepEqual(rows.map(r => [r.file, r.line, r.output]), [[1, 2, 991]]);
  assert.strictEqual(parser.finish().stats, stats);
  assert.throws(() => parser.push(fragment(3), 1, 3), /finished/);
});

test('recognizes either ID, links partial fragments, and does not guess anonymous duplicates', () => {
  const { rows, stats } = parse([
    data({ requestId: 'r' }), data({}, {}, { id: 'm' }),
    data({ requestId: 'r' }, { output_tokens: 3 }, { id: 'm' }),
    data({ requestId: 'r' }), data({}, {}, { id: 'm' }),
    data({ requestId: 'm' }), // separate request and message namespaces
    data({ uuid: 'u' }), data({ uuid: 'u' }), data(), data()
  ]);
  assert.equal(stats.duplicates, 5);
  assert.equal(stats.noId, 2);
  assert.equal(rows.length, 5);
  assert.equal(rows[0].line, 3);
});

test('isolates main, sidechain, agent IDs and separate subagent files', () => {
  const parser = createParser();
  parser.push(data(), 1, 1, 'first.jsonl');
  parser.push(data({ isSidechain: true }), 1, 2, 'first.jsonl');
  parser.push(data({ agentId: 'A' }), 1, 3, 'first.jsonl');
  parser.push(data({ agentId: 'B' }), 1, 4, 'first.jsonl');
  parser.push(data({ agentId: 'A' }), 2, 1, 'subagents/A.jsonl');
  parser.push(data(), 3, 1, 'subagents/workflows/task/B.jsonl');
  parser.push(data(), 4, 1, 'agent-anonymous.jsonl');
  const { rows } = parser.finish();
  assert.deepEqual(rows.map(r => r.role), ['main', 'sub', 'sub', 'sub', 'sub', 'sub', 'sub']);
  assert.deepEqual(rows.map(r => r.session), [1, 2, 3, 4, 3, 5, 6]);
});

test('anonymizes paths and resolves relative project directories after reading all files', () => {
  const parser = createParser();
  parser.push(data(), 1, 1, '.claude/projects/A-PRIVATE/a.jsonl');
  parser.push(data({ cwd: 'C:\\PRIVATE\\' }), 2, 1, 'projects\\A-PRIVATE\\b.jsonl');
  parser.push(data({ cwd: 'c:/private' }), 3, 1, 'c.jsonl');
  parser.push(data(), 4, 1, 'd.jsonl');
  parser.push(data(), 5, 1, '-Users-PRIVATE-other/e.jsonl');
  parser.push(data(), 6, 1, '-Users-PRIVATE-other/f.jsonl');
  const result = parser.finish();
  assert.deepEqual(result.rows.map(r => r.project), [1, 1, 1, 0, 2, 2]);
  assert.doesNotMatch(JSON.stringify(result), /PRIVATE/i);
});

test('does not misassign rows when a directory has conflicting working directories', () => {
  const parser = createParser();
  [{ cwd: '/one' }, {}, { cwd: '/two' }].forEach((item, i) =>
    parser.push(data(item), 1, i + 1, 'projects/team/session.jsonl'));
  assert.deepEqual(parser.finish().rows.map(r => r.project), [1, 0, 2]);
});

test('never returns markup, arbitrary version suffixes or ambiguous timestamps', () => {
  const { rows } = parse([
    data({ version: '2.1.123-private', timestamp: '2026-02-30T01:00:00Z' }, {}, { model: '</script>' }),
    data({ version: '2.1', timestamp: '2026-12-01 10:00:00' }, {}, { model: null }),
    data({ version: '2.1.107', timestamp: 1796054400 }, {}, { model: 'claude-4' })
  ]);
  assert.deepEqual(rows.map(r => [r.version, r.time, r.model]), [
    ['', null, ''], ['', null, ''], ['2.1.107', 1796054400000, 'claude-4']
  ]);
});
