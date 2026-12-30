import { icon, num, renderChart } from './chart.mjs';
import { recommendation, percentChange, spikes, contextSize, gapGroups } from './analyze.mjs';
import { gapLabel } from './report.mjs';

export const id = key => document.getElementById(key);
export const escapeText = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
export const versionTag = v => v ? 'v' + v : '未知版本';
const display = (v, pct) => v == null ? '—' : pct ? v.toFixed(1) + '%' : num(v);
const keyLabel = (v, base) => `<span class="key"><span class="dot ${base?'base':''}"></span>${versionTag(v)}</span>`;
const metrics = [
  ['平均缓存写入','write'], ['平均缓存读取','read'], ['平均输出','output'], ['缓存读取占比','readShare',true],
  ['5 分钟写入占比','shortShare',true], ['纳入请求数','count'], ['缓存写入 P95','p95'], ['平均未缓存输入','input'],
  ['已知缓存时长占比','coverage',true], ['样本写入总量','totalWrite']
];
function change(a,b,share) {
  const d = share ? a == null || b == null ? null : b - a : percentChange(a,b);
  if (d == null) return '<span class="change missing">—</span>';
  const sign = d > 0 ? '+' : d < 0 ? '−' : '';
  const value = Math.abs(d) < .05 && d !== 0 ? '&lt;0.1' : Math.abs(d).toFixed(1);
  return `<span class="change ${d>0?'up':''}">${icon(d>0?'grow':d<0?'shrink':'next')}${sign}${value}${share?' pp':'%'}</span>`;
}
function table(head, rows, cls) {
  return `<div class="tablebox"><table class="${cls}"><thead><tr>${head.map(h=>'<th scope="col">' + h + '</th>').join('')}</tr></thead>
    <tbody>${rows.map(row=>'<tr>' + row.map(c=>'<td>' + c + '</td>').join('') + '</tr>').join('')}</tbody></table></div>`;
}
function metricTable(r,f) {
  const head = r.single ? ['指标',keyLabel(f.after)] : ['指标', keyLabel(f.before,true),keyLabel(f.after),'变化'];
  const rows = metrics.map(([label,key,pct])=>{
    const unit = !pct && key !== 'count' && key !== 'totalWrite' ? '<span class="units">（tokens / 请求）</span>' : '';
    const a = r.first[key], b = r.last[key];
    return r.single ? [label + unit, display(b,pct)] : [label+unit,display(a,pct),display(b,pct),change(a,b,pct)];
  });
  return table(head, rows, 'metrics');
}
function spikeTable(res, data) {
  if (!res.b.length) return '<div class="empty">没有纳入统计的目标版本请求。可调整筛选或匹配条件。</div>';
  const rows = spikes(res).map(r=>[
    `<span class="sourcefile">${escapeText(data.names[r.file-1])}</span> · 第 ${r.line} 行`,
    r.role === 'main' ? '主会话' : '子代理', num(contextSize(r)), num(r.write),
    r.short != null && r.long != null && r.write > 0 ? display(100*r.short/r.write,true) : '—',
    formatGap(r.gapMs)
  ]);
  return '<p class="hint">当前统计样本中目标版写入量最高的 12 条以内。响应间隔仅供核查，文件名只在本地显示。</p>' +
    table(['日志位置','角色','输入上下文','缓存写入','5 分钟占比','响应间隔'],rows,'spikes');
}

function formatGap(gapMs) {
  if (gapMs == null) return gapLabel('unknown', document.documentElement.lang);
  const minutes = Math.floor(gapMs / 60_000);
  const seconds = (gapMs % 60_000) / 1000;
  return (minutes ? num(minutes) + ' 分钟 ' : '') + seconds + ' 秒';
}

export const method = `<h3>匹配相似请求</h3>
<p>先按工作目录、模型和主会话或子代理分组，再按输入上下文长度排序，一对一取样。较长的一侧不得超过较短侧的 1.25 倍。项目、模型或输入计数未知的请求不配对。缺少工作目录时尝试用项目文件夹识别。</p>
<p>上下文长度 = 未缓存输入 + 缓存读取 + 缓存写入。折线最多分 10 组，按上下文从小到大排列，纵轴是各组的平均缓存写入。匹配时按双方平均长度排序，否则分别排序。横轴不代表时间。</p>
<h3>响应间隔</h3>
<p>按同一文件的源行顺序计算相邻有效响应之间的时间差。只比较同一项目和会话，主会话及各子代理分别计算。重叠文件中的同一响应只计一次用量，在各自文件中仍可作为相邻响应的时间参照。切换筛选沿用已计算的间隔。</p>
<p>按原始毫秒分为小于 5 分钟、5 分钟起至不足 60 分钟、60 分钟及以上，以及未知。每个文件视为独立片段。片段或会话的首条、相邻时间缺失或倒退、项目、会话或子代理身份不明时归为未知。</p>
<p>间隔筛选可单独使用。按时间间隔匹配默认关闭，开启后只在同一间隔组配对。未知组内的配对只表示双方都缺少可计算的间隔。</p>
<p>相邻响应可跨版本或模型。间隔只能作为近似线索，无法证明缓存已过期或仍然有效。模型切换可能影响缓存复用，本次写入的时长无法推知上一条的有效期。</p>
<h3>指标怎么算</h3>
<p>缓存读取占比 = 读取 ÷（读取 + 写入）。5 分钟写入占比只统计同时记录两种时长且合计相符的写入。已知缓存时长占比表示这部分写入占全部写入的比例。P95 取升序第 ⌈0.95 × 请求数⌉ 条。pp 表示百分点。</p>
<p>破折号表示无数据或分母为零。缺失输入或输出时，相应平均值仅统计字段有效的请求。匹配后任务仍可能不同。日志无法还原套餐扣费，也无法证明升级导致了变化。</p>`;

function gapStatsTable(res, filters) {
  const lang = document.documentElement.lang;
  const sides = [[filters.after, res.gapStats.target]];
  if (!res.single) sides.unshift([filters.before, res.gapStats.baseline]);
  const mean = new Intl.NumberFormat('en-US', {maximumFractionDigits: 1});
  const meanWrite = n => n == null ? '—' : n > 0 && n < .1 ? '&lt;0.1' : mean.format(n);
  const rows = sides.flatMap(([version, side]) => gapGroups.map(group => {
    const filtered = side.filtered[group], analyzed = side.analyzed[group];
    const cell = (key, format) => res.pair
      ? `${format(filtered[key])} → ${format(analyzed[key])}` : format(analyzed[key]);
    return [versionTag(version), gapLabel(group, lang), cell('count', num),
      cell('totalWrite', num), cell('meanWrite', meanWrite)];
  }));
  return `<h3>按响应间隔汇总</h3>
    <p>间隔筛选 · ${gapLabel(res.gapFilter, lang)} · ${res.gapMatched ? '按时间间隔匹配已开启' : '按时间间隔匹配已关闭'}</p>
    <p>${res.pair ? '每格按「筛选后 → 纳入统计」显示，只有配对成功的请求纳入统计。' : '当前筛选后的请求全部纳入统计。'}写入量以 token 计。</p>
    ${table(['CLI 版本', '响应间隔', '请求数', '写入总量', '每请求平均写入'], rows, 'gap-stats')}`;
}

function sampleNotes(res,filters,data) {
  const {stats:s,rows} = data;
  return `<div class="notes"><h3>样本范围</h3>
    <p>${data.demo?'当前为合成示例。':''}读取 ${num(s.files)} 个文件、${num(s.lines)} 行。忽略 ${num(s.ignored)} 行，剔除 ${num(s.invalid)} 行无效记录（其中 ${num(s.incomplete)} 行缺缓存计数），合并 ${num(s.duplicates)} 行重复记录，保留 ${num(rows.length)} 条请求。</p>
    <p>${num(s.noId)} 条缺去重标识，${num(s.ttlMismatch)} 行缓存时长合计不符。${num(rows.filter(x=>!x.version).length)} 条版本未知，${num(rows.filter(x=>!x.project).length)} 条项目未知。存在已知版本时，版本未知的记录不参与统计。</p>
    <p>${res.single?'':'基准版筛选后 '+num(res.rawA)+' 条，纳入 '+num(res.a.length)+' 条。'}目标版筛选后 ${num(res.rawB)} 条，纳入 ${num(res.b.length)} 条。纳入样本的有效输入计数 ${num(res.first.inputs + res.last.inputs)} 条，有效输出计数 ${num(res.first.outputs + res.last.outputs)} 条。</p>
    <p>仅统计含 usage 的 assistant 响应，按消息或请求标识合并重复行，缺失时尝试使用记录 UUID。重复片段优先保留输出量较大的行，不累计。</p>
    ${gapStatsTable(res, filters)}
    ${method}</div>`;
}
export function renderDetails(tab, res, f, data) {
  document.querySelectorAll('[data-tab]').forEach(el=>el.setAttribute('aria-pressed', String(el.dataset.tab===tab)));
  id('details').innerHTML = tab === 'spikes' ? spikeTable(res,data) : tab === 'sample' ? sampleNotes(res,f,data) : metricTable(res,f);
}
export function showResult(res,f,data) {
  const {first:a,last:b,single} = res;
  id('legend').innerHTML = (single ? '' : keyLabel(f.before,true)) + keyLabel(f.after);
  id('figure').innerHTML = `<strong>${num(b.write)}</strong> tokens ${single?'':change(a.write,b.write)}`;
  id('summary').innerHTML = metrics.slice(3,6).map(([name,key,pct])=>`
    <div class="sumrow"><span>${key==='count' && res.pair ? '可比请求数' : name}</span>
    <span>${single?'':display(a[key],pct)}</span>${single?'<span></span>':icon('next')}<b>${display(b[key],pct)}</b>${single?'':change(a[key],b[key],pct)}</div>`).join('');
  id('advice').textContent = recommendation(res);
  const notes = [];
  if (a.count > a.inputs || b.count > b.inputs) notes.push('输入长度未知的记录仅计入表格和摘要，不参与绘图。');
  if (!data.demo) {
    if (single) notes.push('当前只有一个版本，显示单版本统计。');
    if (data.stats.invalid) notes.push('已剔除 ' + num(data.stats.invalid) + ' 行无效记录。');
    if (data.rows.some(r=>!r.version) && f.after) notes.push('已排除版本未知的请求。');
    if (res.pair) notes.push(`筛选后 ${num(res.rawA)} / ${num(res.rawB)} 条，匹配 ${num(a.count)} 对。`);
    else if (!single) notes.push('正在比较未匹配的样本。');
  }
  id('notice').hidden = !notes.length;
  id('notice').innerHTML = notes.join(' ') + '<button class="link" id="viewNotes">查看口径</button>';
  renderChart(id('chart'), res, versionTag(f.before),versionTag(f.after));
}
