import { Router } from "express";
import https from "https";

const router = Router();

let cache: { rates: Record<string, number>; fetchedAt: number } | null = null;
const CACHE_TTL = 60 * 60 * 1000; // 1 hour

async function fetchTCMBRates(): Promise<Record<string, number>> {
  if (cache && Date.now() - cache.fetchedAt < CACHE_TTL) {
    return cache.rates;
  }

  return new Promise((resolve, reject) => {
    const url = "https://www.tcmb.gov.tr/kurlar/today.xml";
    https.get(url, { headers: { "User-Agent": "Mozilla/5.0" } }, (res) => {
      let xml = "";
      res.on("data", (chunk) => { xml += chunk; });
      res.on("end", () => {
        const rates: Record<string, number> = {};
        const currencyRegex = /<Currency[^>]*CurrencyCode="([A-Z]+)"[^>]*>[\s\S]*?<ForexSelling>([\d.]+)<\/ForexSelling>/g;
        let match;
        while ((match = currencyRegex.exec(xml)) !== null) {
          const code = match[1];
          const rate = parseFloat(match[2]);
          if (!isNaN(rate)) rates[code] = rate;
        }
        cache = { rates, fetchedAt: Date.now() };
        resolve(rates);
      });
      res.on("error", reject);
    }).on("error", reject);
  });
}

router.get("/", async (req, res) => {
  try {
    const rates = await fetchTCMBRates();
    const currencies = ["USD", "EUR", "GBP", "AED", "SAR"];
    const result: Record<string, number> = {};
    for (const c of currencies) {
      if (rates[c]) result[c] = rates[c];
    }
    res.json({ rates: result, source: "TCMB", date: new Date().toISOString().slice(0, 10) });
  } catch (err) {
    res.status(503).json({ error: "Kur bilgisi alınamadı", rates: {} });
  }
});

export default router;
