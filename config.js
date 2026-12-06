/*
 * config.js  —  shared settings for the whole project.
 * Edit your watchlist and indices here ONCE; both scripts read from this file.
 */

module.exports = {
  // Your watchlist: exact NSE symbols (used by both the price script and the
  // research/announcements script).
  WATCHLIST: ["RELIANCE", "TCS", "INFY", "HDFCBANK", "ICICIBANK", "SBIN", "BHARTIARTL"],

  // Indices to capture in market_data.xlsx (Yahoo Finance tickers).
  INDICES: [
    { label: "NIFTY 50", ticker: "^NSEI" },
    { label: "NIFTY BANK", ticker: "^NSEBANK" },
    { label: "NIFTY IT", ticker: "^CNXIT" },
    { label: "NIFTY MIDCAP 50", ticker: "^NSEMDCP50" },
    { label: "INDIA VIX", ticker: "^INDIAVIX" },
  ],

  // How many days back to pull corporate announcements.
  ANNOUNCEMENT_DAYS: 45,
};
