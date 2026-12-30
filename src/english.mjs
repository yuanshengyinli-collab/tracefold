// Build-time only. No translation dictionary or lookup code ships in either UI.
const copy = {
  'index.html': {
    'lang="zh-CN"': 'lang="en"',
    'Claude Code 用量对比': 'Claude Code usage comparison',
    '本地处理': 'Local only',
    '使用说明': 'Guide',
    '导入日志': 'Import logs',
    '用量对比': 'Cache usage',
    '对比 Claude Code 不同版本的缓存写入和读取。': 'Compare cache writes and reads across Claude Code versions.',
    '导出报告': 'Export report',
    '筛选与匹配': 'Filters and matching',
    '基准版本': 'Baseline version',
    '交换两个版本': 'Swap versions',
    '对照版本': 'Target version',
    '模型': 'Model',
    '角色': 'Role',
    '全部角色': 'All roles',
    '主会话': 'Main',
    '子代理': 'Subagents',
    '匹配相似请求': 'Match requests',
    '响应间隔选项': 'Response gap options',
    '响应间隔': 'Response gap',
    '按时间间隔匹配': 'Match by response gap',
    '按时间间隔匹配需要两个版本，并启用「匹配相似请求」。间隔筛选仍可用。': 'Gap matching requires two versions with Match requests on. You can still filter by gap.',
    '每次请求的缓存写入': 'Cache writes per request',
    '查看指标说明': 'How metrics work',
    '诊断摘要': 'Summary',
    '建议': 'What to check',
    '分析明细': 'Analysis details',
    '指标明细': 'Metrics',
    '大额写入': 'Top writes',
    '样本说明': 'Method',
    '仅在当前页面处理。统计无法还原订阅额度或实际账单。': 'Logs stay in this tab. Token counts cannot tell you your quota or bill.',
    '恢复示例并清空日志': 'Clear logs and load demo',
    '关闭': 'Close',
    '请在启用 JavaScript 的浏览器中打开。': 'Open this page in a browser with JavaScript enabled.'
  },
  'main.mjs': {
    '示例与其他日志不能混合分析，请分批导入。原数据已保留。': 'Import the demo and other logs separately. Previous data kept.',
    '示例数据': 'Demo',
    '本地日志': 'Local logs',
    '无基准': 'No baseline',
    '全部模型': 'All models',
    '未知模型': 'Unknown model',
    '　': ' &nbsp; ',
    '指标说明': 'How metrics work',
    '使用说明': 'Guide',
    'TraceFold 比较 Claude Code 的本地日志，帮助查找更新前后每次请求的缓存写入差异。': 'TraceFold uses local Claude Code logs to compare cache writes per request before and after an update.',
    '1. 找到项目日志': '1. Find your logs',
    '在“导入日志”中一次选择同一项目更新前后的多个 .jsonl 文件，或选择整个项目文件夹。自定义数据目录请使用对应路径。建议只选相关会话。': 'Choose Import logs and select .jsonl files for the same project from both versions in one batch. You can also select a project folder. If you changed your data directory, use that location. Include only relevant sessions.',
    '2. 选两个版本': '2. Pick two versions',
    '左侧是基准版，右侧是目标版。先看匹配结果，再关闭匹配核对总请求数。单个版本可看指标和大额写入。': 'The baseline is on the left and the target is on the right. Compare matched requests first, then turn matching off to check totals. Metrics and Top writes also work with a single version.',
    '用「响应间隔」查看某一组请求，单个版本也适用。开启「匹配相似请求」后，可再开启「按时间间隔匹配」，只将同一间隔组的请求配对。「样本说明」列出筛选后与纳入统计的分组汇总。':
      'Use Response gap to view one group, including with a single version. With Match requests on, enable Match by response gap to pair within groups. Method shows the totals after filtering and after matching.',
    '3. 分享汇总': '3. Share a summary',
    '报告仅包含版本号、筛选范围和汇总统计。请先预览再自行分享。关闭或刷新页面即可清空导入内容。': 'Reports include only version numbers, filter scope and aggregate statistics. Review the preview before sharing. Close or refresh this tab to clear imported logs.',
    '下载合成示例 .jsonl': 'Download synthetic demo (.jsonl)',
    '导出脱敏报告': 'Export summary',
    '仅包含版本和汇总统计，不含文件名、路径、模型名、时间、会话标识或对话内容。请先检查下方预览。': 'Review the summary below. It excludes filenames, paths, model names, timestamps, session IDs and conversation content.',
    '报告语言': 'Report language',
    '<option value="zh">中文 · Markdown</option><option value="en">English · Markdown</option>': '<option value="en">English · Markdown</option><option value="zh">Chinese · Markdown</option>',
    '脱敏报告预览': 'Report preview',
    '复制内容': 'Copy',
    '下载 .md': 'Save .md',
    '已复制': 'Copied',
    '已选中，请手动复制': 'Selected. Copy manually.',
    '导入本地日志': 'Import local logs',
    '一次选取升级前后的 Claude Code 日志，导入成功后将替换当前数据。所有内容仅在本机处理。': 'Select Claude Code logs from both versions at once. A successful import replaces the current data. Everything stays on this device.',
    '拖放 .jsonl 文件到这里': 'Drop .jsonl files here',
    '选择文件': 'Choose files',
    '选择文件夹': 'Choose folder',
    '支持多选，也可导入 .ndjson 文件': 'Select multiple files. Supports .ndjson too.',
    '默认日志位置': 'Default log folders',
    '文件夹模式仅处理其中的 JSONL 和 NDJSON 文件。选单个项目可缩短等待时间。关闭此窗口可取消读取。': 'Only JSONL and NDJSON files are read. Pick one project for a faster import. Close this dialog to cancel.',
    '没有找到 .jsonl 或 .ndjson 文件。文件夹请用“选择文件夹”导入。': 'No .jsonl or .ndjson files found. To import a folder, use Choose folder.',
    '正在本地分析': 'Analyzing locally',
    '取消导入': 'Cancel import',
    '文件 ': 'File ',
    '未找到有效的 Claude Code 缓存记录。无效行 ${num(parsed.stats.invalid)}，忽略行 ${num(parsed.stats.ignored)}。请检查 message.usage 的缓存读写计数。原数据已保留。': 'No usable Claude Code cache records. Invalid lines · ${num(parsed.stats.invalid)}. Ignored lines · ${num(parsed.stats.ignored)}. Check cache read and write counters in message.usage. Previous data kept.',
    '单行过大，请选择较小的会话日志。': 'A line is too large. Choose a smaller session log.',
    '读取失败，请检查文件权限和 UTF-8 编码。原数据已保留。': 'Could not read the logs. Check file permissions and UTF-8 encoding. Previous data kept.'
  },
  'view.mjs': {
    '输入长度未知的记录仅计入表格和摘要，不参与绘图。': 'Requests without input sizes appear in tables and summaries only.',
    '未知版本': 'Unknown',
    '平均缓存写入': 'Mean writes',
    '平均缓存读取': 'Mean reads',
    '平均输出': 'Mean output',
    '缓存读取占比': 'Read share',
    '5 分钟写入占比': '5m share',
    '纳入请求数': 'Requests',
    '缓存写入 P95': 'P95 writes',
    '平均未缓存输入': 'Mean uncached input',
    '已知缓存时长占比': 'TTL coverage',
    '样本写入总量': 'Sample write tokens',
    '指标': 'Metric',
    '变化': 'Change',
    '（tokens / 请求）': ' (tokens/request)',
    '没有纳入统计的目标版本请求。可调整筛选或匹配条件。': 'No target requests were analyzed. Adjust the filters or matching.',
    '第 ${r.line} 行': 'line ${r.line}',
    '主会话': 'Main',
    '子代理': 'Subagent',
    ' 分钟': ' min',
    ' 秒': ' s',
    '当前统计样本中目标版写入量最高的 12 条以内。响应间隔仅供核查，文件名只在本地显示。':
      'Up to 12 target requests with the largest writes in the analyzed sample. Use gaps as a clue when reviewing the logs. Filenames stay local.',
    '日志位置': 'Source',
    '角色': 'Role',
    '输入上下文': 'Input context',
    '缓存写入': 'Writes',
    '5 分钟占比': '5m share',
    '响应间隔': 'Response gap',
    '匹配相似请求': 'Request matching',
    '先按工作目录、模型和主会话或子代理分组，再按输入上下文长度排序，一对一取样。较长的一侧不得超过较短侧的 1.25 倍。项目、模型或输入计数未知的请求不配对。缺少工作目录时尝试用项目文件夹识别。': 'TraceFold groups requests by working directory, model and role, sorts by input context size and pairs them one-to-one. The larger context can be at most 1.25 times the smaller one. If the working directory is missing, TraceFold tries the project folder. Matching skips requests with unknown projects, models or input counts.',
    '上下文长度 = 未缓存输入 + 缓存读取 + 缓存写入。折线最多分 10 组，按上下文从小到大排列，纵轴是各组的平均缓存写入。匹配时按双方平均长度排序，否则分别排序。横轴不代表时间。': 'Input context = uncached input + cache reads + cache writes. Each point shows mean writes in one of up to 10 groups, ordered by context size. Matched pairs use their average context size. Unmatched samples are sorted separately. The horizontal axis does not show time.',
    '按同一文件的源行顺序计算相邻有效响应之间的时间差。只比较同一项目和会话，主会话及各子代理分别计算。重叠文件中的同一响应只计一次用量，在各自文件中仍可作为相邻响应的时间参照。切换筛选沿用已计算的间隔。':
      'TraceFold measures elapsed time between adjacent valid responses in file order within a project and session. The main session and each subagent have separate sequences. A response in overlapping files counts once toward usage and can serve as a timing reference within each file. Filters reuse these measurements.',
    '按原始毫秒分为小于 5 分钟、5 分钟起至不足 60 分钟、60 分钟及以上，以及未知。每个文件视为独立片段。片段或会话的首条、相邻时间缺失或倒退、项目、会话或子代理身份不明时归为未知。':
      'Groups use the original milliseconds. A gap is under 5 minutes, at least 5 and under 60 minutes, at least 60 minutes, or unknown. Each file is a separate fragment. First responses, missing or backwards timestamps, and unidentified projects, sessions, or subagents yield unknown gaps.',
    '间隔筛选可单独使用。按时间间隔匹配默认关闭，开启后只在同一间隔组配对。未知组内的配对只表示双方都缺少可计算的间隔。':
      'The gap filter works independently. Matching by gap is off by default. When enabled, it pairs only within a gap group. An unknown-gap pair means neither response has a measurable gap.',
    '相邻响应可跨版本或模型。间隔只能作为近似线索，无法证明缓存已过期或仍然有效。模型切换可能影响缓存复用，本次写入的时长无法推知上一条的有效期。':
      'Adjacent responses can span versions or models. A gap is a clue and cannot establish whether the cache was valid or had expired. Switching models can affect reuse. The current write lifetime does not tell you the previous cache lifetime.',
    '指标怎么算': 'Metric definitions',
    '缓存读取占比 = 读取 ÷（读取 + 写入）。5 分钟写入占比只统计同时记录两种时长且合计相符的写入。已知缓存时长占比表示这部分写入占全部写入的比例。P95 取升序第 ⌈0.95 × 请求数⌉ 条。pp 表示百分点。': 'Read share = reads ÷ (reads + writes). The 5m share measures five-minute writes among writes with both cache lifetimes recorded and a matching total. TTL coverage is the fraction of all write tokens with this breakdown. P95 is the value at rank ⌈0.95 × request count⌉ in ascending order. The unit pp means percentage points.',
    '破折号表示无数据或分母为零。缺失输入或输出时，相应平均值仅统计字段有效的请求。匹配后任务仍可能不同。日志无法还原套餐扣费，也无法证明升级导致了变化。': 'A dash means missing data or a zero denominator. Input and output averages use only requests with the corresponding count. Matched requests may still involve different tasks. Logs cannot establish subscription charges or prove that an update caused a change.',
    '样本范围': 'Sample details',
    '按响应间隔汇总': 'Response gap breakdown',
    '间隔筛选': 'Gap filter',
    '按时间间隔匹配已开启': 'Gap matching is on',
    '按时间间隔匹配已关闭': 'Gap matching is off',
    '每格按「筛选后 → 纳入统计」显示，只有配对成功的请求纳入统计。':
      'Each cell shows filtered → analyzed. Only paired requests are analyzed. ',
    '当前筛选后的请求全部纳入统计。': 'The analysis includes all filtered requests. ',
    '写入量以 token 计。': 'Writes are measured in tokens.',
    'CLI 版本': 'CLI version',
    '请求数': 'Requests',
    '写入总量': 'Total writes',
    '每请求平均写入': 'Mean writes per request',
    '当前为合成示例。': 'Synthetic demo. ',
    '读取 ${num(s.files)} 个文件、${num(s.lines)} 行。忽略 ${num(s.ignored)} 行，剔除 ${num(s.invalid)} 行无效记录（其中 ${num(s.incomplete)} 行缺缓存计数），合并 ${num(s.duplicates)} 行重复记录，保留 ${num(rows.length)} 条请求。':
      'Files read · ${num(s.files)}. Lines · ${num(s.lines)}. Ignored · ${num(s.ignored)}. Invalid · ${num(s.invalid)} (including ${num(s.incomplete)} missing cache counts). Duplicates merged · ${num(s.duplicates)}. Requests kept · ${num(rows.length)}.',
    '${num(s.noId)} 条缺去重标识，${num(s.ttlMismatch)} 行缓存时长合计不符。${num(rows.filter(x=>!x.version).length)} 条版本未知，${num(rows.filter(x=>!x.project).length)} 条项目未知。存在已知版本时，版本未知的记录不参与统计。':
      'Missing deduplication key · ${num(s.noId)}. Inconsistent TTL totals · ${num(s.ttlMismatch)}. Unknown version · ${num(rows.filter(x=>!x.version).length)}. Unknown project · ${num(rows.filter(x=>!x.project).length)}. When any version is known, records without a version are excluded.',
    '基准版筛选后 ': 'Baseline · ',
    ' 条，纳入 ': ' filtered, ',
    ' 条。': ' analyzed. ',
    '目标版筛选后 ${num(res.rawB)} 条，纳入 ${num(res.b.length)} 条。纳入样本的有效输入计数 ${num(res.first.inputs + res.last.inputs)} 条，有效输出计数 ${num(res.first.outputs + res.last.outputs)} 条。':
      'Target · ${num(res.rawB)} filtered, ${num(res.b.length)} analyzed. Across analyzed requests, ${num(res.first.inputs + res.last.inputs)} have input counts and ${num(res.first.outputs + res.last.outputs)} have output counts.',
    '仅统计含 usage 的 assistant 响应，按消息或请求标识合并重复行，缺失时尝试使用记录 UUID。重复片段优先保留输出量较大的行，不累计。': 'Only assistant responses with usage data count. Duplicate rows are merged by message or request ID, falling back to the record UUID. TraceFold prefers the fragment with more output tokens and never sums duplicates.',
    '可比请求数': 'Matched',
    '当前只有一个版本，显示单版本统计。': 'Showing a single version.',
    '已剔除 ': 'Excluded ',
    ' 行无效记录。': ' invalid records.',
    '已排除版本未知的请求。': 'Requests without a version were excluded.',
    '筛选后 ${num(res.rawA)} / ${num(res.rawB)} 条，匹配 ${num(a.count)} 对。': 'After filtering · ${num(res.rawA)} / ${num(res.rawB)} requests, ${num(a.count)} pairs.',
    '正在比较未匹配的样本。': 'Comparing unpaired requests.',
    '查看口径': 'View method'
  },
  'analyze.mjs': {
    '没有符合条件的配对。请试试关闭按时间间隔匹配，或调整筛选条件。':
      'No pairs found. Try turning off gap matching or adjusting the filters.',
    '没有符合条件的配对。请核对项目、模型、角色和上下文长度，或关闭匹配查看原始样本。': 'No pairs found. Check the project, model, role and context size, or turn off matching to see all requests.',
    '当前筛选下缺少请求。请切换筛选条件或导入另一批日志。': 'Not enough data. Adjust filters or import another batch of logs.',
    '只找到一个版本。先查看大额写入，再一起导入升级前后的日志，即可计算变化。': 'One version found. Check Top writes or import both versions together to measure a change.',
    '只有一个版本，当前不足 10 条请求。可扩大筛选范围，再查看平均值和大额写入。':
      'One version with fewer than 10 requests. Broaden the filters before interpreting averages and top writes.',
    '当前展示原始样本，至少一个版本不足 10 条请求。可扩大筛选范围后复查。':
      'At least one unpaired sample has fewer than 10 requests. Broaden the filters and check again.',
    '当前展示原始样本。项目、模型、角色和上下文长度差异都可能影响结果，建议开启匹配后复核。': 'Projects, models, roles and context sizes may differ. Turn on matching to compare similar requests.',
    '匹配不足 10 对，平均值容易受个别请求影响。建议增加同项目、同模型日志，先查看大额写入。': 'Fewer than 10 pairs. A single large write can skew the mean. Add logs for the same project and model.',
    '配对覆盖率偏低。比较仅反映小部分请求，建议按模型和角色分别复核原始样本。': 'Few requests matched. Check the unpaired results by model and role.',
    '基准版的平均缓存写入为零，无法计算相对变化。请比较写入绝对值和缓存读取占比。': 'Baseline writes are zero, so a relative change is undefined. Compare write counts and read share.',
    '短时写入占比也在上升。请在“样本说明”核对当前样本的间隔分布，再查看“大额写入”。':
      'The share of 5m writes also rose. Check the gap breakdown in Method, then review Top writes.',
    '建议先查看大额写入，核对是否切换了模型、压缩过上下文或更改过工具配置，再用相同任务复测。': 'Review Top writes. Check the logs for model switches, context compaction or tool changes, then repeat the same task.',
    '当前样本未见平均写入大幅增加。若额度仍消耗较快，请关闭匹配，核对两侧请求总数、子代理占比和输出量。': 'No large rise in mean writes. If quota still runs out early, turn off matching and check total requests, subagent use and output.'
  },
  'chart.mjs': {
    '没有可用的对比数据，请调整筛选或匹配条件。': 'No data to plot. Adjust filters or matching.',
    '第 ${i+1} 组 · 平均写入': 'Group ${i+1} · Mean writes',
    '（': ' (n=',
    ' 次）': ')',
    '按上下文长度从小到大分组的平均缓存写入': 'Mean cache writes by increasing input context size',
    '缓存写入（tokens）': 'Cache writes (tokens)',
    '请求分组（按上下文从小到大）': 'Groups by context size'
  }
};

// Complete phrases must be handled before labels embedded in those phrases.
export function localize(filename, text) {
  const name = filename.split(/[\\/]/).pop();
  if (!Object.hasOwn(copy, name)) return text;
  for (const [source, target] of Object.entries(copy[name]).sort(([a], [b]) => b.length - a.length)) {
    text = text.replaceAll(source, () => target);
  }
  const missing = text.split(/\r?\n/).find(line => /[\p{Script=Han}\u3000-\u303F\uFF01-\uFFEF“”]/u.test(line));
  if (missing) throw new Error(`Untranslated UI in ${name}: ${missing.trim()}`);
  return text;
}
