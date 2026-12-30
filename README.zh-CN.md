# TraceFold

[English](README.md) · [简体中文](README.zh-CN.md)

TraceFold 是一款离线的 Claude Code 用量对比工具。升级后如果觉得额度消耗变快，可以导入升级前后的会话日志，比较每次请求的缓存读写，找出写入量最大的记录，并导出脱敏的 Markdown 工单摘要。

[下载中文版](https://github.com/yuanshengyinli-collab/tracefold/releases/latest/download/TraceFold.html) · [Download the English app](https://github.com/yuanshengyinli-collab/tracefold/releases/latest/download/TraceFold.en.html) · [历史版本](https://github.com/yuanshengyinli-collab/tracefold/releases)

![TraceFold 正在比较两个版本的缓存写入，图中为合成示例](docs/images/usage-zh.png)

## 一分钟试用

1. 下载中文版 HTML，用桌面版 Chrome 或 Edge 打开。一个文件即可离线运行。首页会自动载入合成示例。
2. 点击两个版本中间的双向箭头，观察对比结果如何反转。按模型或角色筛选，查看主会话和子代理各自的变化。
3. 打开「大额写入」查看源文件和行号。想试一次实际导入，可以在「使用说明」中下载合成 JSONL 示例。

## 导入自己的日志

| 系统 | 默认日志目录 |
| --- | --- |
| Windows | `%USERPROFILE%\.claude\projects`，可直接粘贴到文件资源管理器地址栏 |
| macOS 或 Linux | `~/.claude/projects/` |

1. 点击「导入日志」，一次选中同一项目在升级前后的 UTF-8 `.jsonl` 或 `.ndjson` 文件，也可以直接选择项目文件夹。若修改过 Claude Code 数据目录，请选择对应的 `projects` 目录。
2. 在左侧选择基准版本，右侧选择对照版本。需要时按模型、主会话或子代理筛选。只有一个版本时也能查看该版本的指标和大额写入。
3. 打开「匹配相似请求」，先看配对数量，再看平均缓存写入和读取占比。关掉匹配可以核对筛选后的请求总数，判断差异是否也来自调用次数。
4. 点击「导出报告」，预览后下载中文或英文 Markdown。导出包含版本、筛选范围和汇总指标。文件名和行号仅在本地的「大额写入」中显示。点击「恢复示例并清空日志」或刷新页面即可清空本次结果。

## 怎样看懂结果

- **每次请求的缓存写入**是当前样本的平均值。**P95** 用于看大额写入的水平。图表横轴按输入上下文长度从小到大分组。
- **缓存读取占比**等于读取量除以读写总量。**5 分钟写入占比**只统计同时记录两种时长且合计相符的写入。**已知缓存时长占比**反映这部分数据的覆盖程度。
- **匹配**在同一项目、模型和角色内一对一进行。输入上下文长度包括未缓存输入、缓存读取与写入。较长的一侧最多是较短一侧的 1.25 倍。「样本说明」列出纳入数量、排除原因和指标公式。
- 对比结果描述的是本次导入的样本。匹配后具体任务仍可能不同。套餐余额与扣费以服务商页面为准。

## 日志兼容性和数据处理

工具读取包含助手响应计数的 Claude Code 会话日志。记录需包含读取量和写入量，或包含读取量及两种写入时长的完整计数。重复响应按消息 ID、请求 ID 或记录 UUID 合并。可识别形如 `2.1.346` 和 `v2.1.346` 的版本。若全部版本未知，会合并为单组查看。无效计数和损坏行会记录在「样本说明」。

导入由选择文件触发，处理结果保存在当前浏览器标签页内存中。导出使用固定的汇总字段，应用通过内容安全策略阻止外部请求。已在桌面版 Chrome 和 Edge 验证。

## 源码构建与测试

需要 Node.js 22 或更高版本。项目没有 npm 依赖。

```bash
git clone https://github.com/yuanshengyinli-collab/tracefold.git
cd tracefold
npm run build
npm test
```

打开生成的 `TraceFold.html` 或 `TraceFold.en.html`。应用源码在 [src](src)，回归测试在 [tests](tests)。构建将应用、许可证和内容安全策略打包到两个可独立运行的 HTML 文件。

如要反馈问题，可在 [GitHub Issues](https://github.com/yuanshengyinli-collab/tracefold/issues) 附上 TraceFold 版本、浏览器和已自行核对的脱敏报告。导入问题可用合成样本说明。

## 开源许可证

[MIT](LICENSE)。
