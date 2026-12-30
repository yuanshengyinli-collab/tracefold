import { gapGroups } from './analyze.mjs';

const gapLabels = {
  all: ['全部间隔', 'All gaps'],
  under5: ['小于 5 分钟', 'Under 5 min'],
  '5to60': ['5 至不足 60 分钟', '5 to under 60 min'],
  '60plus': ['60 分钟及以上', '60 min or more'],
  unknown: ['间隔未知', 'Unknown gap'],
};
export function gapLabel(group, lang) {
  const labels = Object.hasOwn(gapLabels, group) ? gapLabels[group] : gapLabels.all;
  return labels[lang === 'en' ? 1 : 0];
}

// Deliberately allowlist fields. Never serialize result rows, filter values or parser stats.
export function markdownReport(res, filters, stats, demo, lang = 'zh') {
  const en = lang === 'en';
  const t = (zh, english) => en ? english : zh;
  const number = new Intl.NumberFormat(en ? 'en-US' : 'zh-CN', { maximumFractionDigits: 1 });
  const valid = n => typeof n === 'number' && Number.isFinite(n) && n >= 0;
  const count = n => Number.isSafeInteger(n) && n >= 0 ? number.format(n) : '—';
  const format = n => valid(n) ? n > 0 && n < 0.1 ? '<0.1' : number.format(n) : '—';
  const pct = n => valid(n) && n <= 100 ? `${format(n)}%` : '—';
  const version = v => typeof v === 'string' && /^\d{1,6}\.\d{1,6}\.\d{1,8}$/.test(v)
    ? v : t('未知', 'Unknown');
  const { single, pair, first, last, rawA, rawB, delta, gapFilter, gapMatched, gapStats } = res;
  const role = filters.role === 'main' ? t('主会话', 'main')
    : filters.role === 'sub' ? t('子代理', 'subagents')
    : !filters.role ? t('全部角色', 'all roles') : t('未知角色', 'unknown role');
  const model = filters.model == null ? t('全部模型', 'all models') : t('单个模型', 'one model');
  const output = [t('# Claude Code 缓存写入核查', '# Claude Code cache write review'), ''];
  if (demo) output.push(t('> **合成示例，不能作为真实故障证据。**',
    '> **Synthetic demo. Do not submit as evidence of an incident.**'), '');
  output.push(`- ${t('筛选', 'Filters')} · ${model} · ${role}`);
  output.push(`- ${t('间隔筛选', 'Gap filter')} · ${gapLabel(gapFilter, lang)}`,
    `- ${t('按时间间隔匹配', 'Match by response gap')} · ${gapMatched ? t('开启', 'On') : t('关闭', 'Off')}`);
  if (single) {
    output.push(t('- 单版本统计，未做对比。', '- Single version. No comparison performed.'));
  } else if (pair) {
    output.push(t('- 同项目、模型和角色一对一匹配。两侧输入上下文长度中，较大值最多为较小值的 1.25 倍。',
      '- Paired one-to-one by project, model and role. Larger input context ≤ 1.25 × smaller input context.'));
    if (gapMatched) output.push(t('- 仅在同一间隔组内配对。未知组的配对表示双方都缺少可计算间隔。',
      '- Pairs share a gap group. A pair in the unknown group has no measurable gap on either side.'));
  } else {
    output.push(t('- 未配对。项目、模型、角色或上下文构成的变化会影响均值。',
      '- Unpaired. Changes in project, model, role or context mix can affect averages.'));
  }

  const target = [filters.after, rawB, last, gapStats.target];
  const groups = single ? [target] : [[filters.before, rawA, first, gapStats.baseline], target];
  const empty = groups.some(([, , s]) => !valid(s.count) || s.count === 0);
  const same = !single && filters.before === filters.after;
  output.push('');
  if (empty) {
    if (pair && rawA > 0 && rawB > 0) {
      output.push(gapMatched
        ? t('**没有符合条件的配对。** 可调整筛选或关闭按时间间隔匹配。',
          '**No qualifying pairs.** Adjust the filters or turn off gap matching.')
        : t('**没有符合条件的配对。** 请核对项目、模型、角色和上下文长度。',
          '**No qualifying pairs.** Check project, model, role and context length.'));
    } else {
      output.push(t('**筛选后缺少请求。** 请核对版本或调整筛选条件。',
        '**Missing requests after filtering.** Check the versions or adjust the filters.'));
    }
  } else if (same) {
    output.push(t('两侧版本相同，请选择不同版本。', 'Both versions are identical. Select different versions.'));
  } else if (!single && first.write === 0) {
    output.push(t('基准版平均写入为零，无法计算相对变化。', 'The baseline is zero. Relative change is undefined.'));
  } else if (!single && Number.isFinite(delta)) {
    const change = delta !== 0 && Math.abs(delta) < 0.1
      ? (delta > 0 ? t('上升不足 0.1%', 'an increase of less than 0.1%') : t('下降不足 0.1%', 'a decrease of less than 0.1%'))
      : (delta > 0 ? '+' : delta < 0 ? '−' : '') + format(Math.abs(delta)) + '%';
    output.push(t(`**目标版每请求平均缓存写入相对基准版变化 ${change}。**`,
      `**Change in mean cache writes per request from baseline to target · ${change}**`));
  }

  const row = (label, render) => `| ${label} | ${groups.map(([v, raw, s]) => render(s, raw, v)).join(' | ')} |`;
  output.push('', t('## 请求与 token 统计', '## Requests and tokens'), '',
    single ? t('| 指标 | 当前版本 |', '| Metric | Current |')
      : t('| 指标 | 基准版 | 目标版 |', '| Metric | Baseline | Target |'),
    single ? '| --- | ---: |' : '| --- | ---: | ---: |',
    row(t('CLI 版本', 'CLI version'), (_, __, v) => version(v)),
    row(t('筛选后请求数', 'Filtered requests'), (_, raw) => count(raw)),
    row(t('纳入统计的请求数', 'Requests analyzed'), s => count(s.count)));
  if (groups.some(([, , s]) => s.count > 0)) {
    const metric = (label, fn) => row(label, s => s.count > 0 ? fn(s) : '—');
    output.push(
      metric(t('平均缓存写入', 'Mean cache writes'), s => format(s.write)),
      metric(t('缓存写入 P95', 'P95 cache writes'), s => count(s.p95)),
      metric(t('平均缓存读取', 'Mean cache reads'), s => format(s.read)),
      metric(t('读取占缓存读写总量', 'Reads / (reads + writes)'), s => pct(s.readShare)),
      metric(t('5 分钟写入占已知时长写入', '5-minute share of writes with known TTL'), s => pct(s.shortShare)),
      metric(t('已知时长写入占比', 'Writes with known TTL'), s => pct(s.coverage)),
      metric(t('平均输出（有数据的请求数）', 'Mean output (requests with data)'),
        s => s.outputs > 0 ? `${format(s.output)} (${count(s.outputs)})` : '—'));
  }

  output.push('', t('## 按响应间隔汇总', '## Response gap breakdown'), '',
    pair
      ? t('每格按「筛选后 → 纳入统计」显示。只有配对成功的请求纳入统计。',
        'Each cell shows filtered → analyzed. The analysis includes paired requests only.')
      : t('当前筛选后的请求全部纳入统计。', 'The analysis includes all filtered requests.'),
    '',
    t('| CLI 版本 | 响应间隔 | 请求数 | 写入总量 | 每请求平均写入 |',
      '| CLI version | Response gap | Requests | Total writes | Mean writes per request |'),
    '| --- | --- | ---: | ---: | ---: |');
  for (const [v, , , side] of groups) {
    for (const group of gapGroups) {
      const filtered = side.filtered[group], analyzed = side.analyzed[group];
      const cell = (key, render) => pair
        ? `${render(filtered[key])} → ${render(analyzed[key])}` : render(analyzed[key]);
      output.push(`| ${version(v)} | ${gapLabel(group, lang)} | ${cell('count', count)} | ${cell('totalWrite', count)} | ${cell('meanWrite', format)} |`);
    }
  }

  output.push('', t('## 数据质量与复核', '## Data quality and follow-up'), '');
  if (!empty && groups.some(([, , s]) => s.count < 10)) {
    output.push(t('- 样本中有版本不足 10 个请求，均值和 P95 容易受单次请求影响。',
      '- At least one sample has fewer than 10 requests. Individual requests can skew the mean and P95.'));
  }
  if (!empty && pair && first.count < Math.max(rawA, rawB) * 0.25) {
    output.push(t('- 至少一侧配对覆盖率低于 25%，结果可能无法代表所有请求。',
      '- Matching covered less than 25% on at least one side. Results may not generalize.'));
  }
  const totals = [
    [t('文件', 'files'), stats.files], [t('行', 'lines'), stats.lines],
    [t('无效', 'invalid'), stats.invalid], [t('忽略', 'ignored'), stats.ignored],
    [t('合并重复', 'duplicates merged'), stats.duplicates]
  ];
  if (stats.noId > 0) totals.push([t('无法去重', 'no deduplication key'), stats.noId]);
  if (stats.ttlMismatch > 0) totals.push([t('时长分项不符', 'TTL mismatches'), stats.ttlMismatch]);
  output.push(`- ${t('全部导入', 'Entire import')} · ${totals.map(([k, v]) => `${k} ${count(v)}`).join(' · ')}`,
    t('- 间隔按同一文件与会话中相邻有效响应的时间差分组。重复响应只计一次用量。间隔只供参考，无法用来证明缓存已过期。模型切换可能影响复用，本次写入时长无法推知前一次缓存的有效期。',
      '- Gaps measure elapsed time between adjacent valid responses within a file and session. Duplicate responses count once toward usage. A gap cannot establish cache expiry. A model switch can affect reuse, and a current write lifetime cannot establish the preceding cache lifetime.'),
    t('- 破折号表示缺失或不适用。本地 token 数无法还原订阅扣费，也无法单独证明版本导致了变化。',
      '- A dash indicates unavailable or inapplicable data. Local token counts cannot establish subscription charges or causation.'),
    t('- 请在同一任务下复测，核对缓存写入、上下文压缩和工具配置。',
      '- Please retest the same task and check cache writes, context compaction and tool settings.'));
  return output.join('\n') + '\n';
}
