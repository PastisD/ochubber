# OC Hubber

Your OpenCode usage, diagnosed. One command.

```
npx ochubber
```

Reads your local OpenCode database, generates an HTML report. No API keys, no accounts, runs entirely offline.

## What you get

A single HTML report that tells you three things: what you spent, why you spent it, and whether that's normal.

**The diagnosis:**
- Efficiency grade (cache health, model routing, session discipline, tool usage)
- Cache hit rate trend with inflection point detection
- Per-project cost breakdown
- Session intelligence: duration stats, tool usage, activity heatmap
- Model routing analysis with savings recommendations
- 6+ actionable recommendations with estimated savings

**The data:**
- Cost calculated from actual token counts using LiteLLM pricing
- Cache read/write tracking per step
- Tool call analysis (45+ tool types tracked)
- Activity heatmap (hour × day-of-week)
- Subagent visibility through session parent linking

## Install

```
npx ochubber
```

Or globally:

```
npm install -g ochubber
ochubber
```

Node.js 18+. Works on macOS, Windows, Linux.

## Options

```
npx ochubber                              # auto-detect database
npx ochubber --db /path/to/opencode.db    # custom database path
npx ochubber --out my-report.html         # custom output path
npx ochubber --json                       # JSON output instead of HTML
```

## Data source

OC Hubber reads the SQLite database that OpenCode creates locally:

| Platform | Default path |
|----------|-------------|
| Windows  | `%USERPROFILE%\.local\share\opencode\opencode.db` |
| macOS    | `~/Library/Application Support/opencode/opencode.db` |
| Linux    | `~/.local/share/opencode/opencode.db` |

Everything is local. No data leaves your machine.

## How cost works

OpenCode stores token counts per step (input, output, reasoning, cache read, cache write) and the model used. OC Hubber applies LiteLLM pricing to calculate equivalent API cost.

Supported models: Claude (Opus, Sonnet, Haiku), GPT (4o, 4.1, 5.x), Gemini, Qwen, DeepSeek, and free-tier models. Unknown models use conservative default pricing.

## Compared to cchubber

[cchubber](https://github.com/azkhh/cchubber) diagnoses Claude Code usage from JSONL files. OC Hubber does the same for OpenCode from its SQLite database. Different tools for different agents.

## License

MIT
