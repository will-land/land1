import express from "express";

const app = express();
const PORT = process.env.PORT || 5173;

app.use(express.static("public"));

const PRICE_URL = "https://api.poloniex.com/markets/price";
const TICKER_URL = "https://api.poloniex.com/markets/ticker24h";
const MARKETS_URL = "https://api.poloniex.com/markets"; // contém visibleStartTime / tradableStartTime

// Cache: tickers/price = 5s, markets(ref data) = 5min
let cacheFast = null;
let cacheMarkets = null;
const CACHE_FAST_MS = 5000;
const CACHE_MARKETS_MS = 5 * 60 * 1000;

async function getJson(url){
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} em ${url}`);
  return await res.json();
}

app.get("/api/pennies", async (req, res) => {
  try {
    const quote = String(req.query.quote ?? "USDT").toUpperCase();
    const maxPrice = Number(req.query.maxPrice ?? 0.01);
    const minAmount24h = Number(req.query.minAmount24h ?? 0);
    const recentDays = req.query.recentDays ? Number(req.query.recentDays) : null;

    // markets (reference data)
    if (!cacheMarkets || Date.now() - cacheMarkets.ts > CACHE_MARKETS_MS) {
      const markets = await getJson(MARKETS_URL);
      const bySymbol = new Map();
      for (const m of markets) bySymbol.set(m.symbol, m);
      cacheMarkets = { ts: Date.now(), bySymbol };
    }

    // fast data
    if (!cacheFast || Date.now() - cacheFast.ts > CACHE_FAST_MS) {
      const [prices, tickers] = await Promise.all([
        getJson(PRICE_URL),
        getJson(TICKER_URL),
      ]);
      const tickerBySymbol = new Map();
      for (const t of tickers) tickerBySymbol.set(t.symbol, t);
      cacheFast = { ts: Date.now(), prices, tickerBySymbol };
    }

    const { prices, tickerBySymbol } = cacheFast;
    const marketsBySymbol = cacheMarkets.bySymbol;

    const now = Date.now();
    const recentMs = recentDays ? recentDays * 86400000 : null;

    const rows = prices
      .filter((p) => String(p.symbol).endsWith("_" + quote))
      .map((p) => {
        const t = tickerBySymbol.get(p.symbol);
        const m = marketsBySymbol.get(p.symbol);
        const price = Number(p.price);
        const amount24h = t ? Number(t.amount || 0) : 0;

        const tradableStartTime = m?.tradableStartTime ?? null;

        const isRecent = recentMs && tradableStartTime ? (now - tradableStartTime) <= recentMs : false;

        return {
          symbol: p.symbol,
          price,
          dailyChange: t?.dailyChange ?? p.dailyChange ?? null,
          amount24h,
          tradeCount: t?.tradeCount ?? null,
          tradableStartTime,
          visibleStartTime: m?.visibleStartTime ?? null,
          isRecent,
          poloniexMarketUrl: `https://www.poloniex.com/trade/${p.symbol}`,
        };
      })
      .filter((r) => r.price <= maxPrice)
      .filter((r) => r.amount24h >= minAmount24h)
      .filter((r) => (recentMs ? r.isRecent : true));

    res.json({
      quote,
      maxPrice,
      minAmount24h,
      recentDays,
      count: rows.length,
      rows,
      generatedAt: Date.now(),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Erro no servidor: " + (err?.message || String(err)) });
  }
});

app.listen(PORT, () => {
  console.log(`Rodando em http://localhost:${PORT}`);
});
