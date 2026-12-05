/*
 * fetch_market_data.js
 * --------------------------------------------------------------------------
 * Pulls free near-live Indian market data (indices + a watchlist of NSE
 * stocks) and writes it into market_data.xlsx.
 *
 *   Run it with:   node fetch_market_data.js
 *
 * Data source: Yahoo Finance's free quote feed. For NSE-listed stocks we add
 * the ".NS" suffix (e.g. RELIANCE -> RELIANCE.NS), which gives the NSE price.
 * No API key, nothing to sign up for. This works directly from Node.
 *
 * (NSE's own website actively blocks automated calls, so for *live queries
 *  straight from NSE* use the NSE MCP server you set up in VS Code instead.)
 *
 * To change what you track, edit the two lists just below.
 * --------------------------------------------------------------------------
 */

const path = require("path");
const XLSX = require("xlsx");

// ---- YOUR WATCHLIST (plain NSE symbols; ".NS" is added automatically) ----
const WATCHLIST = ["RELIANCE", "TCS", "INFY", "HDFCBANK", "ICICIBANK"];

// ---- INDICES to capture: { label, ticker } (Yahoo ticker) ----
const INDICES = [
  { label: "NIFTY 50", ticker: "^NSEI" },
  { label: "NIFTY BANK", ticker: "^NSEBANK" },
  { label: "NIFTY IT", ticker: "^CNXIT" },
  { label: "NIFTY MIDCAP 50", ticker: "^NSEMDCP50" },
  { label: "INDIA VIX", ticker: "^INDIAVIX" },
];

const OUT_FILE = path.join(__dirname, "market_data.xlsx");
const HEADERS = { "User-Agent": "Mozilla/5.0" };

const round2 = (n) => (typeof n === "number" ? Math.round(n * 100) / 100 : n);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Fetch one symbol from Yahoo and return a tidy object.
async function getQuote(ticker) {
  const url =
    "https://query1.finance.yahoo.com/v8/finance/chart/" +
    encodeURIComponent(ticker) +
    "?interval=1d&range=1d";
  const res = await fetch(url, { headers: HEADERS });
  if (!res.ok) throw new Error("HTTP " + res.status);
  const result = (await res.json()).chart.result[0];
  const m = result.meta || {};
  const bar = ((result.indicators || {}).quote || [])[0] || {};

  const last = m.regularMarketPrice;
  const prev = m.chartPreviousClose ?? m.previousClose;
  const pick = (arr) => (Array.isArray(arr) ? arr.filter((v) => v != null).pop() : undefined);

  const change = last != null && prev != null ? last - prev : undefined;
  return {
    name: m.shortName || m.longName || ticker,
    last: round2(last),
    change: round2(change),
    changePct: change != null && prev ? round2((change / prev) * 100) : undefined,
    open: round2(pick(bar.open)),
    high: round2(m.regularMarketDayHigh ?? pick(bar.high)),
    low: round2(m.regularMarketDayLow ?? pick(bar.low)),
    prevClose: round2(prev),
  };
}

async function collect(items, makeTicker, makeRow) {
  const rows = [];
  for (const it of items) {
    try {
      const q = await getQuote(makeTicker(it));
      rows.push(makeRow(it, q));
      console.log(`  ok   ${makeTicker(it).padEnd(14)} ${q.last ?? "-"}`);
    } catch (e) {
      rows.push(makeRow(it, null));
      console.log(`  FAIL ${makeTicker(it).padEnd(14)} (${e.message})`);
    }
    await sleep(150);
  }
  return rows;
}

async function main() {
  console.log("Fetching indices...");
  const indexRows = await collect(
    INDICES,
    (i) => i.ticker,
    (i, q) => ({
      Index: i.label,
      Last: q ? q.last : "(failed)",
      Change: q && q.change,
      "Change %": q && q.changePct,
      Open: q && q.open,
      High: q && q.high,
      Low: q && q.low,
      "Prev Close": q && q.prevClose,
    })
  );

  console.log("Fetching watchlist...");
  const stockRows = await collect(
    WATCHLIST,
    (sym) => sym + ".NS",
    (sym, q) => ({
      Symbol: sym,
      Company: q ? q.name : "(failed)",
      Last: q && q.last,
      Change: q && q.change,
      "Change %": q && q.changePct,
      Open: q && q.open,
      High: q && q.high,
      Low: q && q.low,
      "Prev Close": q && q.prevClose,
    })
  );

  const stamp = new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" });

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet([
      { Field: "Last updated (IST)", Value: stamp },
      { Field: "Indices captured", Value: indexRows.filter((r) => r.Last !== "(failed)").length },
      { Field: "Stocks captured", Value: stockRows.filter((r) => r.Company !== "(failed)").length },
      { Field: "Source", Value: "Yahoo Finance (NSE prices via .NS suffix)" },
      { Field: "Note", Value: "Near-live, a few minutes delayed." },
    ]),
    "Info"
  );
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(indexRows), "Indices");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(stockRows), "Watchlist");
  XLSX.writeFile(wb, OUT_FILE);

  console.log(`\nSaved to: ${OUT_FILE}`);
  console.log(`Updated (IST): ${stamp}`);
}

main().catch((e) => {
  console.error("\nERROR:", e.message);
  process.exit(1);
});
