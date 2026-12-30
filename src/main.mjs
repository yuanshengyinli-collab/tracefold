import { createParser } from './parse.mjs';
import { versionsOf, addGaps, compare, gapGroups } from './analyze.mjs';
import { sampleLog } from './demo.mjs';
import { markdownReport, gapLabel } from './report.mjs';
import { renderChart, icon, num } from './chart.mjs';
import { id, versionTag, method, renderDetails, showResult, escapeText } from './view.mjs';

const dialog = id('modal');
let data, filters, result, tab, batch = 0;
document.querySelectorAll('[data-i]').forEach(el => el.innerHTML = icon(el.dataset.i));
const gapOptions = ['all', ...gapGroups].map(group => new Option(gapLabel(group, document.documentElement.lang), group));
id('gapFilter').replaceChildren(...gapOptions);
function showTab(next) {
  tab = next;
  renderDetails(tab, result, filters, data);
}
function draw() {
  result = compare(data.rows, filters);
  const gapSwitch = id('matchGaps');
  gapSwitch.disabled = !result.pair;
  gapSwitch.checked = result.gapMatched;
  id('gap-match-help').hidden = result.pair;
  showResult(result, filters, data);
  showTab(tab);
}
function setBatch(parsed, names, demo = false) {
  const rows = addGaps(parsed.rows, parsed.otherOccurrences);
  data = {rows, stats: parsed.stats, names, demo: demo || !!parsed.stats.hasExample};
  const versions = versionsOf(rows).filter(Boolean);
  const before = versions.at(-2) ?? null, after = versions.at(-1) ?? '';
  const matched = before != null && rows.some(r => r.model && r.project && r.input != null);
  filters = {before, after, matched, role:'', model:null, gapFilter:'all', matchGaps:false};
  tab = 'metrics';
  id('source').textContent = data.demo ? '示例数据' : '本地日志';
  id('source').classList.toggle('real', !data.demo);
  id('reset').hidden = demo;
  for (const key of ['before','after']) {
    const select = id(key);
    const opts = versions.length ? versions : [''];
    select.replaceChildren(...opts.map(v=>new Option(versionTag(v),v)));
    if (key === 'before' && before == null) select.replaceChildren(new Option('无基准',''));
    select.value = filters[key] || '';
    select.disabled = before == null;
  }
  id('swap').disabled = id('matched').disabled = before == null;
  id('matched').checked = matched;
  id('gapFilter').value = 'all';
  const models = [...new Set(rows.map(r=>r.model))].sort();
  id('model').replaceChildren(new Option('全部模型','*'),...models.map(m=>new Option(m || '未知模型',m)));
  id('role').value = '';
  draw();
}
function loadExample() {
  const parser = createParser();
  sampleLog().split('\n').forEach((line,i)=>parser.push(line,1,i+1,'example.jsonl'));
  setBatch(parser.finish(), ['example.jsonl'], true);
}
for (const key of ['before','after','model','role','matched','gapFilter','matchGaps']) id(key).onchange = e => {
  const el = e.target, val = el.value;
  if (key === 'after' || key === 'before') {
    const other = key === 'after' ? 'before' : 'after';
    if (val === filters[other]) id(other).value = filters[other] = filters[key];
  }
  filters[key] = el.type === 'checkbox' ? el.checked : val === '*' ? null : val;
  draw();
};
id('swap').onclick = () => {
  [filters.before,filters.after] = [filters.after,filters.before];
  id('before').value = filters.before; id('after').value = filters.after;
  draw();
};
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick = ()=>showTab(b.dataset.tab));
id('notice').onclick = e => {
  if (e.target.id === 'viewNotes') { showTab('sample'); id('details').scrollIntoView({block:'nearest'}); }
};
new ResizeObserver(()=>{
  if (result) renderChart(id('chart'),result,versionTag(filters.before),versionTag(filters.after));
}).observe(id('chart'));

function modal(title,html) {
  id('dialogTitle').textContent = title;
  id('body').innerHTML = html;
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}
function endModal() { batch++; dialog.close(); id('body').replaceChildren(); }
id('close').onclick = endModal;
dialog.oncancel = e => { e.preventDefault(); endModal(); };
dialog.onclick = e => {
  if (e.target !== dialog) return;
  const b = dialog.getBoundingClientRect();
  if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) endModal();
};
function download(str,name,type) {
  const url = URL.createObjectURL(new Blob([str],{type:type+';charset=utf-8'}));
  const a = document.createElement('a');
  a.href=url; a.download=name; document.body.append(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
}
const locations = '<div class="path">Windows　%USERPROFILE%&#92;.claude&#92;projects<br>macOS / Linux　~/.claude/projects</div>';
id('explain').onclick = () => modal('指标说明',method);
id('help').onclick = () => {
  modal('使用说明',`<p>TraceFold 比较 Claude Code 的本地日志，帮助查找更新前后每次请求的缓存写入差异。</p>
    <h3>1. 找到项目日志</h3>${locations}<p>在“导入日志”中一次选择同一项目更新前后的多个 .jsonl 文件，或选择整个项目文件夹。自定义数据目录请使用对应路径。建议只选相关会话。</p>
    <h3>2. 选两个版本</h3><p>左侧是基准版，右侧是目标版。先看匹配结果，再关闭匹配核对总请求数。单个版本可看指标和大额写入。</p>
    <p>用「响应间隔」查看某一组请求，单个版本也适用。开启「匹配相似请求」后，可再开启「按时间间隔匹配」，只将同一间隔组的请求配对。「样本说明」列出筛选后与纳入统计的分组汇总。</p>
    <h3>3. 分享汇总</h3><p>报告仅包含版本号、筛选范围和汇总统计。请先预览再自行分享。关闭或刷新页面即可清空导入内容。</p>
    <button class="link" id="getSample">下载合成示例 .jsonl</button>`);
  id('getSample').onclick = ()=>download(sampleLog(),'TraceFold-example.jsonl','application/x-ndjson');
};
id('export').onclick = () => {
  modal('导出脱敏报告',`<p>仅包含版本和汇总统计，不含文件名、路径、模型名、时间、会话标识或对话内容。请先检查下方预览。</p>
    <label class="select"><select id="language" aria-label="报告语言"><option value="zh">中文 · Markdown</option><option value="en">English · Markdown</option></select>${icon('down')}</label>
    <p><textarea id="preview" readonly spellcheck="false" aria-label="脱敏报告预览"></textarea></p>
    <div class="actions"><button id="copy">复制内容</button><button id="save" class="primary">${icon('download')}下载 .md</button></div>`);
  const preview = id('preview');
  const lang = id('language');
  lang.onchange = ()=>{
    preview.value = markdownReport(result,filters,data.stats,data.demo,lang.value);
    id('copy').textContent = '复制内容';
  };
  lang.onchange();
  id('copy').onclick = async e => {
    const button = e.currentTarget;
    try { await navigator.clipboard.writeText(preview.value); button.textContent = '已复制'; }
    catch { preview.select(); button.textContent = '已选中，请手动复制'; }
  };
  id('save').onclick = ()=>download(preview.value,'TraceFold-'+(data.demo?'demo-':'')+lang.value+'.md','text/markdown');
};
function importDialog(error='') {
  modal('导入本地日志',`${error?'<div role="alert" class="warn">'+escapeText(error)+'</div>':''}
    <p>一次选取升级前后的 Claude Code 日志，导入成功后将替换当前数据。所有内容仅在本机处理。</p>
    <div class="drop" id="drop">${icon('upload')}<h3>拖放 .jsonl 文件到这里</h3>
      <div class="actions"><button class="primary" id="choose">选择文件</button><button id="dir">选择文件夹</button></div>
      <small>支持多选，也可导入 .ndjson 文件</small>
    </div>
    <p>默认日志位置</p>${locations}
    <p class="hint">文件夹模式仅处理其中的 JSONL 和 NDJSON 文件。选单个项目可缩短等待时间。关闭此窗口可取消读取。</p>`);
  id('choose').onclick = ()=>id('files').click();
  id('dir').onclick = ()=>id('folder').click();
  if (!('webkitdirectory' in id('folder'))) id('dir').hidden = true;
  const drop = id('drop');
  drop.ondragover = e => {e.preventDefault();drop.classList.add('active');};
  drop.ondragleave = ()=>drop.classList.remove('active');
  drop.ondrop = e => { e.preventDefault(); importLogs(Array.from(e.dataTransfer.files)); };
}

// Stream UTF-8 by slices so long sessions never need a second complete in-memory copy.
async function importLogs(selected) {
  const files = selected.filter(f=>/\.(jsonl|ndjson)$/i.test(f.name));
  if (!files.length) return importDialog('没有找到 .jsonl 或 .ndjson 文件。文件夹请用“选择文件夹”导入。');
  const job = ++batch;
  const total = files.reduce((s,f)=>s + f.size,0);
  const parser = createParser();
  let bytes = 0;
  modal('正在本地分析', '<p id="progressLabel"></p><progress id="progress" max="100"></progress><div class="actions"><button id="abort">取消导入</button></div>');
  id('abort').onclick = endModal;
  try {
    for (const [index,file] of files.entries()) {
      const decoder = new TextDecoder('utf-8',{fatal:true});
      let pending = '', line = 0;
      const size = 512*1024;
      const push = str=>parser.push(str,index+1,++line,file.webkitRelativePath || file.name);
      for (let offset=0;offset<file.size;offset+=size) {
        const chunk = await file.slice(offset,offset+size).arrayBuffer();
        if (job !== batch) return;
        const lines = (pending + decoder.decode(chunk,{stream:true})).split('\n');
        pending = lines.pop();
        if (pending.length > 32*1024*1024) throw new RangeError();
        for (const str of lines) push(str);
        bytes += chunk.byteLength;
        id('progressLabel').textContent = '文件 '+(index+1)+' / '+files.length+' · '+Math.round(bytes*100/total)+'%';
        id('progress').value = bytes*100/total;
      }
      pending += decoder.decode();
      if (pending) push(pending);
    }
    const parsed = parser.finish();
    if (parsed.stats.hasExample && parsed.stats.hasLocal) return importDialog('示例与其他日志不能混合分析，请分批导入。原数据已保留。');
    parsed.stats.files = files.length;
    if (!parsed.rows.length) return importDialog(`未找到有效的 Claude Code 缓存记录。无效行 ${num(parsed.stats.invalid)}，忽略行 ${num(parsed.stats.ignored)}。请检查 message.usage 的缓存读写计数。原数据已保留。`);
    setBatch(parsed,files.map(f=>f.name));
    endModal();
  } catch (err) {
    if (job === batch) importDialog(err instanceof RangeError ? '单行过大，请选择较小的会话日志。' :
      '读取失败，请检查文件权限和 UTF-8 编码。原数据已保留。');
  }
}
for (const key of ['files','folder']) id(key).onchange = e=>{
  const files = Array.from(e.target.files); e.target.value = '';
  if (files.length) importLogs(files);
};
id('import').onclick = ()=>importDialog();
id('reset').onclick = loadExample;
window.addEventListener('dragover',e=>e.preventDefault());
window.addEventListener('drop',e=>e.preventDefault());
loadExample();
