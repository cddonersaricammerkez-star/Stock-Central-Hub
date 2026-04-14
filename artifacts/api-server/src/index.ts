import app from "./app";
import { logger } from "./lib/logger";
import { syncTrendyolOrders } from "./routes/trendyol";

const rawPort = process.env["PORT"];

if (!rawPort) {
  throw new Error(
    "PORT environment variable is required but was not provided.",
  );
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

app.listen(port, (err) => {
  if (err) {
    logger.error({ err }, "Error listening on port");
    process.exit(1);
  }

  logger.info({ port }, "Server listening");

  // Start background Trendyol sync — runs every 30 minutes
  const SYNC_INTERVAL_MS = 30 * 60 * 1000;
  const runSync = async () => {
    try {
      const result = await syncTrendyolOrders(6);
      if (result.synced > 0 || result.skipped > 0) {
        logger.info({ ...result }, "Trendyol arka plan senkronizasyonu tamamlandı");
      }
    } catch (err) {
      logger.warn({ err }, "Trendyol arka plan senkronizasyonu başarısız (config eksik olabilir)");
    }
  };

  // Initial sync after 10 seconds (after server is ready)
  setTimeout(runSync, 10_000);
  setInterval(runSync, SYNC_INTERVAL_MS);
});
