import { groupsFor } from './analyze.mjs';

const marks = {
  layers:'<path fill="currentColor" stroke="none" d="M12 1 23 6.4 12 12 1 6.4zm-9 9 9 4.5 9-4.5 2 1.4L12 17 1 11.4zm0 5 9 4.5 9-4.5 2 1.4L12 22 1 16.4z"/>',
  shield:'<path d="M12 2c3 2 6.2 2.8 9 3v6c0 5-5 9-9 11-4-2-9-6-9-11V5c2.8-.2 6-1 9-3Z"/><path d="m9 12 2 2 4-5"/>',
  upload:'<path d="M3 14v6h18v-6M12 15V3m-5 5 5-5 5 5"/>',
  download:'<path d="M3 15v6h18v-6M12 3v13m-5-5 5 5 5-5"/>',
  down:'<path d="m6 9 6 6 6-6"/>',
  swap:'<path d="M2 12h20m-5-5 5 5-5 5M7 7l-5 5 5 5"/>',
  next:'<path d="M3 12h17m-6-6 6 6-6 6"/>',
  grow:'<path d="M5 19 19 5M8 5h11v11"/>',
  shrink:'<path d="m5 5 14 14M8 19h11V8"/>',
  info:'<circle cx="12" cy="12" r="9.5"/><path d="M12 11v5M12 7.5V8"/>',
  activity:'<path d="M1 12h6l3-10 5 20 3-10h5"/>',
  book:'<path d="M12 6c-2.4-2.2-7.5-2.5-10-1v15c2.5-1.5 7.6-1.2 10 1 2.4-2.2 7.5-2.5 10-1V5c-2.5-1.5-7.6-1.2-10 1Zm0 0v15"/>',
  close:'<path d="m6 6 12 12M6 18 18 6"/>'
};
export const icon = name => `<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" fill="none" stroke-linejoin="round" stroke-linecap="round">${marks[name]}</svg>`;
export const num = n => n == null ? '—' : Math.round(n).toLocaleString('en-US');
const tick = n => n < 100000 ? num(n) : n < 1e6 ? n / 1000 + 'k' : +(n / 1e6).toFixed(2) + 'M';
function axis(target, count) {
  const step = Math.max(1, target / count);
  const scale = 10 ** Math.floor(Math.log10(step));
  const size = Math.ceil(([1,1.5,2,2.5,3,4,5,6,8,10].find(x => x * scale >= step) || 10) * scale);
  return [size, Math.max(1, Math.ceil(target / size))];
}
export function renderChart(el, result, v1, v2) {
  const groups = groupsFor(result);
  if (!groups.length) {
    el.innerHTML = '<div class="empty">没有可用的对比数据，请调整筛选或匹配条件。</div>';
    return;
  }
  const w = el.clientWidth, h = el.clientHeight, small = w < 510;
  if (!w || !h) return;
  const [step, n] = axis(Math.max(1,...groups.flatMap(g => [g.left?.write || 0, g.right.write])), small ? 5 : 8);
  const limit = step * n, bottom = h - (small ? 41 : 49), top = 14;
  const left = small ? 50 : 90, right = w - (small ? 6 : 10), unit = (right - left) / groups.length;
  const x = i => left + unit * (i + .5), y = v => bottom - v / limit * (bottom - top);
  const grid = Array.from({length:n+1}, (_, i) => `
    <path d="M${left} ${y(step*i)}H${right}" stroke="#aebbd0" stroke-dasharray="2 3"/>
    <text text-anchor="end" x="${left-8}" y="${y(step*i)+4}">${tick(step*i)}</text>`).join('');
  function curve(side,color) {
    if (!groups[0][side]) return '';
    const coords = groups.map((g,i) => [x(i), y(g[side].write)]);
    const d = 'M' + coords.map(p => p.join(',')).join(' L');
    const dots = coords.map(([px,py]) => `<circle cx="${px}" cy="${py}" r="${small ? 3.5 : 5.7}" fill="${color}" stroke="white" stroke-width="1.5"/>`).join('');
    return `${side === 'right' ? `<path d="${d} V${bottom} H${x(0)}Z" fill="url(#wash)"/>` : ''}
    <path d="${d}" stroke="${color}" stroke-linejoin="round" stroke-width="${small ? 2.6 : 3.6}" fill="none"/>${dots}`;
  }
  const label = (i,g) => `第 ${i+1} 组 · 平均写入${g.left ? '\n' + v1 + '  ' + num(g.left.write) + '（' + g.left.n + ' 次）' : ''}\n${v2}  ${num(g.right.write)}（${g.right.n} 次）`;
  const hits = groups.map((g,i) => `<g class="hit" tabindex="0" role="img" aria-label="${label(i,g)}">
    <rect x="${x(i)-unit/2}" y="0" width="${unit}" height="${bottom}"/>
    <text text-anchor="middle" x="${x(i)}" y="${bottom+20}">${i+1}</text></g>`).join('');
  el.innerHTML = `<svg role="group" aria-label="按上下文长度从小到大分组的平均缓存写入" viewBox="0 0 ${w} ${h}">
    <defs><linearGradient id="wash" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#6297ff" stop-opacity=".48"/><stop offset="1" stop-color="#6297ff" stop-opacity=".10"/>
    </linearGradient></defs>${grid}
    <path d="M${left} ${top}V${bottom}H${right}" fill="none" stroke="#8996ab"/>
    ${small ? '' : `<text text-anchor="middle" transform="translate(12 ${(top+bottom)/2}) rotate(-90)">缓存写入（tokens）</text>`}
    <text text-anchor="middle" x="${(left+right)/2}" y="${h-3}">请求分组（按上下文从小到大）</text>
    ${curve('right','#143cff')}${curve('left','#758cff')}${hits}</svg><div class="tip" hidden></div>`;
  const tip = el.querySelector('.tip');
  el.querySelectorAll('.hit').forEach((node,i)=>{
    const show = () => {
      tip.hidden = false; tip.style.whiteSpace = 'pre'; tip.textContent = label(i,groups[i]);
      tip.style.left = Math.max(0,Math.min(x(i)-tip.offsetWidth/2,w-tip.offsetWidth)) + 'px';
    };
    const hide = () => { tip.hidden = true; };
    node.onpointerenter = node.onfocus = node.onclick = show;
    node.onpointerleave = node.onblur = hide;
    node.onkeydown = e => { if (e.key === 'Escape') hide(); };
  });
}
