// Metadata only. Do not retain the parsed record, file name, prompt or tool output.
export function createParser() {
  const stats = { lines: 0, invalid: 0, ignored: 0, duplicates: 0, files: 0,
    incomplete: 0, ttlMismatch: 0, noId: 0 };
  const files = new Map(), projects = new Map(), sessions = new Map();
  const aliases = new Map(), records = new Set();
  const folderProjects = new Map();
  let result;

  const object = v => v !== null && typeof v === 'object' && !Array.isArray(v);
  const count = v => Number.isSafeInteger(v) && v >= 0;
  const text = (v, limit = 256) => typeof v === 'string' && v.length <= limit ? v.trim() : '';
  const numberFor = (map, key) => {
    if (!map.has(key)) map.set(key, map.size + 1);
    return map.get(key);
  };
  const pathKey = value => {
    const name = text(value, 4096).replace(/\\/g, '/').replace(/(.)\/$/, '$1');
    return /^(?:[A-Za-z]:|\/\/)/.test(name) ? name.toLowerCase() : name;
  };
  function fileInfo(path) {
    const pieces = pathKey(path).split('/');
    const index = pieces.lastIndexOf('projects');
    // A folder picker can start at .claude, projects or the encoded project itself.
    const dir = index >= 0 && index + 2 < pieces.length ? pieces[index + 1]
      : pieces.length > 1 && /^(?:-|[a-z]--)/i.test(pieces[0]) ? pieces[0] : '';
    const name = pieces.at(-1);
    return {
      dir, sub: pieces.slice(0, -1).includes('subagents') || /^agent-.*\.jsonl$/i.test(name)
    };
  }
  function timestamp(value) {
    if (Number.isSafeInteger(value) && value >= 0 && value <= 8640000000000000) {
      return value >= 1e9 && value < 1e10 ? value * 1000 : value;
    }
    // No implicit machine timezone or Date.parse's permissive free-form inputs.
    const iso = text(value, 48);
    if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/i.test(iso)) return null;
    const time = Date.parse(iso);
    if (!Number.isFinite(time)) return null;
    return new Date(iso.slice(0, 10)).toISOString().slice(0, 10) === iso.slice(0, 10) ? time : null;
  }

  function counters(usage) {
    const ttl = usage.cache_creation;
    if (ttl != null && !object(ttl)) return null;
    const input = usage.input_tokens ?? null, output = usage.output_tokens ?? null;
    const read = usage.cache_read_input_tokens;
    let write = usage.cache_creation_input_tokens;
    let short = ttl?.ephemeral_5m_input_tokens ?? null, long = ttl?.ephemeral_1h_input_tokens ?? null;
    if ([input, output, read, write, short, long].some(x => x != null && !count(x))) return null;
    if (write == null && short !== null && long !== null) write = short + long;
    if (read == null || write == null) {
      stats.incomplete++;
      return null; // Omitted counters are unknown, never assumed zero.
    }
    if (!count(input + output + read + write)) return null;
    if (short > write || long > write || (short !== null && long !== null && short + long !== write)) {
      // The explicit total is still usable. Do not assign the residual to a TTL.
      stats.ttlMismatch++;
      short = long = null;
    }
    return { input, output, read, write, short, long };
  }

  // Streaming fragments repeat cumulative totals. Keep a single real row, including
  // its source line, even if a copied file replays an earlier partial fragment last.
  function prefer(a, b) {
    const score = r => (r.version !== '') + (r.model !== '') + (r.time !== null)
      + (r.short !== null) + (r.long !== null) + (r.input !== null) + (r.project !== 0);
    const diff = (b.output ?? -1) - (a.output ?? -1)
      || (b.read + b.write) - (a.read + a.write) || score(b) - score(a);
    return diff > 0 ? b : a;
  }

  // Counts use one representative. Each source file still needs its own timing
  // reference when the same response is present in overlapping fragments.
  function keepFileOccurrence(entry, candidate) {
    if (!entry.byFile && entry.row.file === candidate.file) return;
    entry.byFile ??= new Map([[entry.row.file, entry.row]]);
    const existing = entry.byFile.get(candidate.file);
    entry.byFile.set(candidate.file, existing ? prefer(existing, candidate) : candidate);
  }

  function retain(row, message, request, uuid) {
    const keys = [];
    if (message) keys.push('m:' + message);
    if (request) keys.push('r:' + request);
    if (!keys.length && uuid) keys.push('u:' + uuid);
    if (!keys.length) stats.noId++;
    const a = aliases.get(keys[0]), b = aliases.get(keys[1]);
    let entry = a || b;
    if (!entry) {
      entry = { row, keys: [] };
      records.add(entry);
    } else {
      stats.duplicates++;
      if (a && b && a !== b) {
        // A later fragment may link a message-only and a request-only fragment.
        if (a.keys.length < b.keys.length) entry = b;
        const other = entry === a ? b : a;
        keepFileOccurrence(entry, other.row);
        if (other.byFile) {
          for (const occurrence of other.byFile.values()) keepFileOccurrence(entry, occurrence);
        }
        entry.row = prefer(entry.row, other.row);
        records.delete(other);
        for (const key of other.keys) {
          aliases.set(key, entry);
          entry.keys.push(key);
        }
        stats.duplicates++;
      }
      keepFileOccurrence(entry, row);
      entry.row = prefer(entry.row, row);
    }
    for (const key of keys) {
      if (aliases.has(key)) continue;
      aliases.set(key, entry);
      entry.keys.push(key);
    }
  }

  function push(line, fileNo, lineNo, relativePath) {
    if (result) throw new Error('Parser already finished');
    if (!files.has(fileNo)) {
      files.set(fileNo, fileInfo(relativePath));
      stats.files++;
    }
    stats.lines++;
    if (typeof line !== 'string') { stats.invalid++; return; }
    if (!line.trim()) { stats.ignored++; return; }
    let item;
    try { item = JSON.parse(line.charCodeAt(0) === 0xfeff ? line.slice(1) : line); }
    catch { stats.invalid++; return; }
    if (!object(item)) { stats.invalid++; return; }
    const msg = item.message;
    if ((item.type != null ? item.type !== 'assistant' : msg?.role !== 'assistant')
      || item.isApiErrorMessage || item.isSynthetic || msg?.isSynthetic
      || (msg?.role != null && msg.role !== 'assistant')
      || /^<?synthetic>?$/i.test(text(msg?.model))) { stats.ignored++; return; }
    if (!object(msg)) { stats.invalid++; return; }
    if (msg.usage == null) { stats.ignored++; return; }
    if (!object(msg.usage)) { stats.invalid++; return; }
    const usage = counters(msg.usage);
    if (!usage) { stats.invalid++; return; }
    if (item.traceFoldSample === true) stats.hasExample = true;
    else stats.hasLocal = true;

    const info = files.get(fileNo), cwd = pathKey(item.cwd);
    const project = cwd ? numberFor(projects, 'cwd:' + cwd) : 0;
    if (project && info.dir) {
      const known = folderProjects.get(info.dir);
      folderProjects.set(info.dir, known === undefined || known === project ? project : 0);
    }
    const agent = text(item.agentId);
    const sessionId = text(item.sessionId);
    const role = info.sub || item.isSidechain === true || agent ? 'sub' : 'main';
    // An unnamed sidechain in a shared file could belong to any subagent.
    const knownStream = sessionId && (role === 'main' || agent || info.sub);
    const session = knownStream ? numberFor(sessions, JSON.stringify([
      sessionId, role, role === 'sub' ? agent || fileNo : null
    ])) : 0;
    const version = /^v?(\d{1,6}\.\d{1,6}\.\d{1,8})$/i.exec(text(item.version))?.[1] || '';
    const model = text(msg.model, 160);
    retain({
      file: fileNo, line: lineNo, version,
      model: /^[a-z0-9][a-z0-9._:/+\[\]@-]*$/i.test(model) ? model : '',
      role, project, session, time: timestamp(item.timestamp), ...usage
    }, text(msg.id), text(item.requestId), text(item.uuid));
  }

  function finish() {
    if (result) return result;
    const rows = [], otherOccurrences = [];
    function resolveProject(row) {
      const dir = files.get(row.file).dir;
      if (!row.project && dir) row.project = folderProjects.get(dir) ?? numberFor(projects, 'dir:' + dir);
      return row;
    }
    for (const {row} of records) {
      resolveProject(row);
      rows.push(row);
    }
    for (const {row, byFile} of records) {
      if (!byFile) continue;
      for (const [file, occurrence] of byFile) {
        if (file === row.file) continue;
        const {line, project, session, role, time} = resolveProject(occurrence);
        otherOccurrences.push({file, line, project, session, role, time});
      }
    }
    result = { rows, stats, otherOccurrences };
    // Discard all private lookup keys once anonymous groups have been resolved.
    for (const map of [files, projects, sessions, folderProjects, aliases, records]) map.clear();
    return result;
  }
  return { push, finish };
}
