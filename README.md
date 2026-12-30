# TraceFold

[English](README.md) · [简体中文](README.zh-CN.md)

TraceFold is an offline browser tool for comparing Claude Code cache usage across CLI versions. Load local session logs to check how much cache each request wrote, find the largest writes, and export a redacted Markdown summary for a bug report.

[Download the English app](https://github.com/yuanshengyinli-collab/tracefold/releases/latest/download/TraceFold.en.html) · [下载中文版](https://github.com/yuanshengyinli-collab/tracefold/releases/latest/download/TraceFold.html) · [All releases](https://github.com/yuanshengyinli-collab/tracefold/releases)

![TraceFold comparing cache writes across two versions in the synthetic demo](docs/images/usage-en.png)

## Try it in a minute

1. Download the HTML file and open it in desktop Chrome or Edge. The page opens with a synthetic demo. It runs locally as a single file.
2. Use **Swap versions** to reverse the comparison. Change the model or select **Subagents** to see how the sample changes.
3. Open **Top writes** to see the source file and line for each large write. Use **Guide** to download the synthetic JSONL file if you want to test the import.

## Compare your own logs

| Platform | Default log folder |
| --- | --- |
| Windows | `%USERPROFILE%\.claude\projects` (paste into File Explorer) |
| macOS or Linux | `~/.claude/projects/` |

1. Choose **Import logs**. Select UTF-8 `.jsonl` or `.ndjson` session files from the same project before and after an update. You can also choose the project folder. If you changed your Claude Code data directory, use its corresponding `projects` folder.
2. Select a baseline on the left and a target on the right. Filter by model and role as needed. With one version, the app shows that version's metrics and largest writes.
3. Turn on **Match requests** to pair requests in the same project, model, and role with similar input context sizes. Read the number of matched pairs before drawing conclusions. Turn matching off to compare the full filtered samples and see whether the number of requests also changed.
4. Choose **Export report** to preview and download the Markdown summary. It includes version numbers, filter settings, and aggregate usage by gap group. Filenames, row locations, and individual response gaps appear only in the local **Top writes** table. To start over, choose **Clear logs and load demo** or reload the page.

## Compare by response gap

- **Response gap** filters both version samples and also works in single-version mode. The four groups are under 5 minutes, at least 5 and under 60 minutes, at least 60 minutes, and unknown. The millisecond boundaries are applied before any display formatting. **All gaps** keeps all four groups available.
- **Match by response gap** starts off. With two versions and **Match requests** on, it also requires matched requests to share a gap group. Two unknown gaps can pair with each other. The **Method** tab shows request count, total writes, and mean writes per request for each version and group. If matching is on, each cell shows filtered → analyzed. With matching off, all filtered requests enter the analysis.
- TraceFold measures gaps once during import, between adjacent valid responses in source order within a file, project, and session. The main session and each identified subagent have separate sequences. A duplicate response counts once and takes its gap from the retained occurrence. Copies can serve as timing references in their own files. A file starts a new fragment. The first response, missing or backwards timestamps, and unidentified projects, sessions, or subagents yield unknown gaps. Changing filters leaves these measurements intact.
- Adjacent responses can span versions or models. A gap is an approximate clue and cannot establish cache expiry or continued validity. A model switch can affect reuse. The current write lifetime cannot establish the previous cache lifetime.

## How to read the comparison

- **Cache writes per request** is the arithmetic mean in the selected sample. **P95 writes** helps show how large writes get at the upper end of the sample. The chart groups requests by input context size. Its horizontal axis runs from smaller to larger contexts.
- **Read share** is cache reads divided by reads plus writes. **5m share** uses writes with a consistent breakdown into both lifetimes. **TTL coverage** shows what proportion of write tokens have that breakdown.
- **Matching** pairs each request at most once. Input context size is uncached input plus cache reads and writes. A pair's larger context can be up to 1.25 times the smaller one. The **Method** tab shows exclusions, sample counts, and metric definitions.
- Comparisons describe the imported sample. Matched requests may still come from different tasks. Use your provider's account page for quota and charges.

## Supported logs and privacy

TraceFold reads Claude Code session logs with assistant response usage counters. It requires cache reads and writes, or cache reads and both write lifetime counters. It counts an assistant response once when repeated rows share a message ID, request ID, or fallback record UUID. It supports release versions such as `2.1.346` and `v2.1.346`. Unknown versions appear as a single group when none of the logs have a recognized version. The parser reports unreadable records and missing counters in **Method**.

Analysis runs in the browser tab. TraceFold processes only the files you select and keeps the results in memory. Downloaded reports contain a fixed set of aggregate fields. The app uses a content security policy that blocks network requests. Browser compatibility has been checked with desktop Chrome and Edge.

## Build and test

Use Node.js 22 or later. The project has zero npm dependencies.

```bash
git clone https://github.com/yuanshengyinli-collab/tracefold.git
cd tracefold
npm run build
npm test
```

Open the generated `TraceFold.en.html` or `TraceFold.html`. Implementation files live in [src](src), with regression tests in [tests](tests). The build embeds the application and license in each HTML file and computes the content security policy hash.

To report a problem, use [GitHub Issues](https://github.com/yuanshengyinli-collab/tracefold/issues). Include the TraceFold release, browser, and a report you have reviewed. Synthetic examples are enough to show parser problems without exposing session contents.

## License

[MIT](LICENSE).
