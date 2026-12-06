/*
 * fetch_research.js
 * --------------------------------------------------------------------------
 * Builds a research pack for your watchlist and writes it to research_data.xlsx:
 *   - "Announcements" : recent NSE corporate filings per stock (with PDF links)
 *   - "Resources"     : curated links for concall transcripts & deeper research
 *   - "Info"          : run metadata
 *
 *   Run it with:   node fetch_research.js
 *
 * How it works: NSE's announcements API is reachable only from Windows' web
 * client (not Node), so a small helper (nse_research.ps1) does the fetching and
 * hands the data back as JSON. The research links are built as plain URLs.
 * --------------------------------------------------------------------------
 */

const { execFileSync } = require("child_process");
const path = require("path");
const XLSX = require("xlsx");
const { WATCHLIST, ANNOUNCEMENT_DAYS } = require("./config");

const DAYS = ANNOUNCEMENT_DAYS || 45;
const OUT_FILE = path.join(__dirname, "research_data.xlsx");
const PS_HELPER = path.join(__dirname, "nse_research.ps1");

const clean = (t) => (t == null ? "" : String(t).replace(/\s+/g, " ").trim());
const cap = (t, n) => (t.length > n ? t.slice(0, n - 1) + "…" : t);

function fetchAnnouncements() {
  console.log(`Fetching NSE announcements for ${WATCHLIST.length} stocks (last ${DAYS} days)...`);
  const out = execFileSync(
    "powershell",
    ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", PS_HELPER,
     "-Symbols", WATCHLIST.join(","), "-Days", String(DAYS)],
    { encoding: "utf8", maxBuffer: 80 * 1024 * 1024 }
  );
  return JSON.parse(out);
}

// Curated research links per stock (always work — they are just URLs to open).
function resourceRows(sym) {
  const s = encodeURIComponent(sym);
  return [
    { Symbol: sym, Resource: "NSE company page (quotes, filings, board meetings)",
      Link: `https://www.nseindia.com/get-quotes/equity?symbol=${s}` },
    { Symbol: sym, Resource: "Screener.in — financials + Concall transcripts & notes",
      Link: `https://www.screener.in/company/${s}/consolidated/` },
    { Symbol: sym, Resource: "Concall / earnings-call transcript (web search)",
      Link: `https://www.google.com/search?q=${s}+earnings+call+concall+transcript` },
    { Symbol: sym, Resource: "Annual reports & investor presentations (web search)",
      Link: `https://www.google.com/search?q=${s}+investor+presentation+annual+report+filetype:pdf` },
  ];
}

function main() {
  const data = fetchAnnouncements();
  const bysymbol = data.announcements || {};

  // ---- Announcements sheet ----
  const annRows = [];
  for (const sym of WATCHLIST) {
    const list = Array.isArray(bysymbol[sym]) ? bysymbol[sym] : [];
    for (const a of list) {
      annRows.push({
        Symbol: sym,
        Date: clean(a.date),
        Subject: clean(a.subject),
        Detail: cap(clean(a.detail), 600),
        "Attachment (PDF)": clean(a.attachment),
      });
    }
    console.log(`  ${sym.padEnd(10)} ${list.length} announcement(s)`);
  }

  // ---- Resources sheet ----
  const resRows = [];
  for (const sym of WATCHLIST) resRows.push(...resourceRows(sym));

  // ---- Info sheet ----
  const stamp = new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" });
  const infoRows = [
    { Field: "Generated (IST)", Value: stamp },
    { Field: "Lookback window", Value: DAYS + " days" },
    { Field: "Stocks covered", Value: WATCHLIST.join(", ") },
    { Field: "Total announcements", Value: annRows.length },
    { Field: "Announcements source", Value: "NSE corporate-announcements API" },
    { Field: "Resources note", Value: "Open the links in a browser for concalls/reports." },
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(infoRows), "Info");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(
    annRows.length ? annRows : [{ Symbol: "(none found in window)" }]), "Announcements");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(resRows), "Resources");
  XLSX.writeFile(wb, OUT_FILE);

  console.log(`\nSaved ${annRows.length} announcements + ${resRows.length} resource links.`);
  console.log(`File: ${OUT_FILE}`);
  console.log(`Generated (IST): ${stamp}`);
}

try {
  main();
} catch (e) {
  console.error("\nERROR:", e.message);
  console.error("Make sure nse_research.ps1 is in this folder, then try again.");
  process.exit(1);
}
