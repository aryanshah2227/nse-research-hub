# NSE Research Hub

A small toolkit to pull Indian market data into Excel and to query NSE live
data from your AI tools in VS Code.

## What's in here

| File | What it does |
|------|--------------|
| `config.js` | **Your settings** — watchlist + indices, edited once, used by both scripts. |
| `fetch_market_data.js` | Fetches near-live indices + your watchlist and writes `market_data.xlsx`. |
| `fetch_research.js` | Fetches NSE corporate announcements + research links into `research_data.xlsx`. |
| `nse_research.ps1` | Helper that fetches NSE announcements via Windows' web client. |
| `market_data.xlsx`, `research_data.xlsx` | The output files (recreated each run). |
| `.vscode/mcp.json` | Connects VS Code to NSE's official MCP servers. |

## 1. Run the data script

In a terminal **inside this folder**:

```powershell
node fetch_market_data.js
```

It creates `market_data.xlsx` with three sheets: **Info**, **Indices**, **Watchlist**.

**To change what you track:** open `config.js` and edit the `WATCHLIST` and
`INDICES` lists (NSE symbols like `RELIANCE`, `SBIN`). Both scripts use them.

> Data comes from Yahoo Finance's free feed (NSE prices, `.NS` suffix). It's
> near-live — a few minutes delayed — and only moves during market hours
> (Mon–Fri, 9:15am–3:30pm IST).

## 1b. Build the research pack

```powershell
node fetch_research.js
```

Creates `research_data.xlsx` with three sheets:
- **Announcements** — recent NSE corporate filings for each watchlist stock, each
  with a direct link to the official PDF.
- **Resources** — curated links per stock (NSE page, Screener.in for concall
  transcripts, and searches for investor presentations / annual reports).
- **Info** — run details (lookback window, counts).

> Announcements come straight from NSE's `corporate-announcements` API. The
> lookback window is `ANNOUNCEMENT_DAYS` in `config.js` (default 45 days).

## 2. NSE MCP servers in VS Code

`.vscode/mcp.json` points VS Code at NSE's two official servers:
- **nse-live-market** — near-live market snapshot
- **nse-bhavcopy** — end-of-day data for the last ~5 years

**To use them you need:** VS Code with the **GitHub Copilot** + **Copilot Chat**
extensions, and Copilot's **Agent mode**.

**To start + verify:**
1. Open this folder in VS Code.
2. Open `.vscode/mcp.json` — a small **▶ Start** link appears above each server. Click it.
3. The status should turn to **Running** (click "X tools" to see what each offers).
4. Open Copilot Chat, switch to **Agent** mode, and ask something like
   *"Using the NSE tools, what's the NIFTY 50 level right now?"*

## 3. fnm / Node is now automatic

Your PowerShell profile (`$PROFILE`) now loads `fnm` on every new terminal, so
`node` works immediately — no need to run the `fnm env` command each time.

## Troubleshooting

- **`node` not found:** close and reopen the terminal (the profile loads on start).
- **Script prints `FAIL` for a symbol:** check the NSE symbol spelling, or the
  market may be closed. Re-run after a moment.
- **MCP server won't start:** confirm the Copilot extensions are installed and
  you're on a recent VS Code.
