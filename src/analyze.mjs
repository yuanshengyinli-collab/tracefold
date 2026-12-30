// Pure analysis. No file access. A request is represented by one de-duplicated usage record.
export const contextSize = r => r.input == null ? null : r.input + r.read + r.write;
export const versionsOf = rows => [...new Set(rows.map(r => r.version))]
  .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
export const percentChange = (a, b) => a == null || b == null || a === 0 ? null : (b - a) / a * 100;
const sumOf = (rows, key) => rows.reduce((s, r) => s + r[key], 0);
const byContext = (a, b) => (contextSize(a) ?? Infinity) - (contextSize(b) ?? Infinity)
  || a.time - b.time || a.file - b.file || a.line - b.line;

export const gapGroups = ['under5', '5to60', '60plus', 'unknown'];

export function gapGroup(gapMs) {
  if (!Number.isFinite(gapMs) || gapMs < 0) return 'unknown';
  if (gapMs < 5 * 60_000) return 'under5';
  if (gapMs < 60 * 60_000) return '5to60';
  return '60plus';
}

function strata(rows, matchGaps) {
  const map = new Map();
  for (const r of rows) {
    if (!r.project || !r.model || contextSize(r) == null) continue;
    const parts = [r.project, r.model, r.role];
    if (matchGaps) parts.push(gapGroup(r.gapMs));
    const key = JSON.stringify(parts);
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(r);
  }
  return map;
}

// Sorted two-pointer caliper matching. Symmetric, no reuse. Never match on the outcome.
export function matchRows(left, right, matchGaps = false) {
  const subjects = strata(right, matchGaps), pairs = [];
  for (const [key, a] of strata(left, matchGaps)) {
    const b = subjects.get(key);
    if (!b) continue;
    a.sort(byContext); b.sort(byContext);
    let i = 0, j = 0;
    while (i < a.length && j < b.length) {
      const u = contextSize(a[i]), v = contextSize(b[j]);
      if (u * 1.25 < v) i++;
      else if (v * 1.25 < u) j++;
      else pairs.push([a[i++], b[j++], u + v]);
    }
  }
  pairs.sort((a, b) => a[2] - b[2] || a[0].project - b[0].project
    || a[0].model.localeCompare(b[0].model, 'en') || a[0].role.localeCompare(b[0].role, 'en')
    || (matchGaps ? gapGroup(a[0].gapMs).localeCompare(gapGroup(b[0].gapMs), 'en') : 0));
  return [pairs.map(p => p[0]), pairs.map(p => p[1])];
}

export function summarize(rows) {
  const count = rows.length, write = sumOf(rows, 'write'), read = sumOf(rows, 'read');
  const outputRows = rows.filter(r => r.output != null);
  const inputRows = rows.filter(r => r.input != null);
  const known = rows.filter(r => r.short != null && r.long != null);
  const knownWrites = sumOf(known, 'write');
  const avg = (rs, key) => rs.length ? sumOf(rs, key) / rs.length : null;
  const sorted = rows.map(r => r.write).sort((a,b) => a - b);
  return {
    count, write: avg(rows, 'write'), read: avg(rows, 'read'),
    output: avg(outputRows, 'output'), outputs: outputRows.length,
    input: avg(inputRows, 'input'), inputs: inputRows.length,
    readShare: write + read > 0 ? 100 * read / (write + read) : null,
    shortShare: knownWrites > 0 ? 100 * sumOf(known, 'short') / knownWrites : null,
    coverage: write ? 100 * knownWrites / write : null,
    totalWrite: write, p95: sorted[Math.ceil(count * .95) - 1] ?? null
  };
}

function summarizeGaps(rows) {
  const groups = Object.fromEntries(gapGroups.map(key => [key, {count: 0, totalWrite: 0, meanWrite: null}]));
  for (const row of rows) {
    const group = groups[gapGroup(row.gapMs)];
    group.count++;
    group.totalWrite += row.write;
  }
  for (const group of Object.values(groups)) {
    if (group.count) group.meanWrite = group.totalWrite / group.count;
  }
  return groups;
}

export function compare(rows, {before, after, model, role, matched, gapFilter = 'all', matchGaps = false}) {
  const selectedGap = gapGroups.includes(gapFilter) ? gapFilter : 'all';
  const selected = rows.filter(r => (model == null || model === r.model) && (!role || r.role === role)
    && (selectedGap === 'all' || gapGroup(r.gapMs) === selectedGap));
  const left = before == null ? [] : selected.filter(r => r.version === before);
  const right = selected.filter(r => r.version === after);
  const pair = Boolean(matched && before != null);
  const gapMatched = pair && matchGaps === true;
  const [a, b] = pair ? matchRows(left, right, gapMatched) : [left.sort(byContext), right.sort(byContext)];
  const first = summarize(a), last = summarize(b);
  const filteredA = summarizeGaps(left), filteredB = summarizeGaps(right);
  const gapStats = {
    baseline: {filtered: filteredA, analyzed: pair ? summarizeGaps(a) : filteredA},
    target: {filtered: filteredB, analyzed: pair ? summarizeGaps(b) : filteredB},
  };
  return {a, b, first, last, pair, rawA: left.length, rawB: right.length,
    gapFilter: selectedGap, gapMatched, gapStats, delta: percentChange(first.write, last.write), single: before == null};
}

// Group both sides by ascending input context. Matched mode preserves the same pair indices.
export function groupsFor(result) {
  const {single} = result;
  const a = result.a.filter(r => contextSize(r) != null);
  const b = result.b.filter(r => contextSize(r) != null);
  const count = Math.min(10, single ? b.length : a.length, b.length);
  function bucket(rows, i) {
    if (!rows.length) return null;
    const group = rows.slice(Math.floor(i * rows.length / count), Math.floor((i + 1) * rows.length / count));
    return {write: sumOf(group, 'write') / group.length, n: group.length};
  }
  return Array.from({length: count}, (_, i) => ({left: bucket(a, i), right: bucket(b, i)}));
}

export function recommendation(res) {
  const {single, a, b, pair, first, last, delta, rawA, rawB, gapMatched} = res;
  if (!b.length || (!single && !a.length)) {
    if (pair && rawA && rawB) {
      if (gapMatched) return '没有符合条件的配对。请试试关闭按时间间隔匹配，或调整筛选条件。';
      return '没有符合条件的配对。请核对项目、模型、角色和上下文长度，或关闭匹配查看原始样本。';
    }
    return '当前筛选下缺少请求。请切换筛选条件或导入另一批日志。';
  }
  if (single) {
    if (b.length < 10) return '只有一个版本，当前不足 10 条请求。可扩大筛选范围，再查看平均值和大额写入。';
    return '只找到一个版本。先查看大额写入，再一起导入升级前后的日志，即可计算变化。';
  }
  if (!pair) {
    if (Math.min(a.length, b.length) < 10) return '当前展示原始样本，至少一个版本不足 10 条请求。可扩大筛选范围后复查。';
    return '当前展示原始样本。项目、模型、角色和上下文长度差异都可能影响结果，建议开启匹配后复核。';
  }
  if (a.length < 10) return '匹配不足 10 对，平均值容易受个别请求影响。建议增加同项目、同模型日志，先查看大额写入。';
  if (a.length < Math.max(rawA, rawB) * .25) return '配对覆盖率偏低。比较仅反映小部分请求，建议按模型和角色分别复核原始样本。';
  if (delta == null) return '基准版的平均缓存写入为零，无法计算相对变化。请比较写入绝对值和缓存读取占比。';
  if (delta >= 15) {
    if (first.shortShare != null && last.shortShare != null && last.shortShare - first.shortShare >= 5
        && first.coverage >= 90 && last.coverage >= 90)
      return '短时写入占比也在上升。请在“样本说明”核对当前样本的间隔分布，再查看“大额写入”。';
    return '建议先查看大额写入，核对是否切换了模型、压缩过上下文或更改过工具配置，再用相同任务复测。';
  }
  return '当前样本未见平均写入大幅增加。若额度仍消耗较快，请关闭匹配，核对两侧请求总数、子代理占比和输出量。';
}

export function spikes(result) {
  // Gaps must be measured against the original stream, before matching/filtering.
  return result.b.slice().sort((a,b) => b.write - a.write).slice(0, 12);
}
export function addGaps(rows, otherOccurrences = []) {
  const last = new Map();
  // Each file is a fragment. Use source order so an undated response breaks the
  // chain, and never connect the start of one fragment to a different file.
  const sourceRows = [...rows, ...otherOccurrences].sort((a, b) => a.file - b.file || a.line - b.line);
  for (const row of sourceRows) {
    row.gapMs = null;
    if (!row.project || !row.session) continue;
    const stream = JSON.stringify([row.file, row.project, row.session, row.role]);
    const previous = last.get(stream);
    const time = Number.isFinite(row.time) ? row.time : null;
    if (previous != null && time != null && time >= previous) row.gapMs = time - previous;
    last.set(stream, time);
  }
  return rows;
}
