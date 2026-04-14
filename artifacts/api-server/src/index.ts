import app from "./app";
import { logger } from "./lib/logger";
import { syncTrendyolOrders } from "./routes/trendyol";
import { syncHepsiburadaOrders } from "./routes/hepsiburada";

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

  const SYNC_INTERVAL_MS = 30 * 60 * 1000;

  const runTrendyolSync = async () => {
    try {
      const result = await syncTrendyolOrders(6);
      if (result.synced > 0 || result.skipped > 0) {
        logger.info({ ...result }, "Trendyol arka plan senkronizasyonu tamamlandı");
      }
    } catch (err) {
      logger.warn({ err }, "Trendyol arka plan senkronizasyonu başarısız");
    }
  };

  const runHepsiburadaSync = async () => {
    try {
      const result = await syncHepsiburadaOrders(6);
      if (result.synced > 0 || result.skipped > 0) {
        logger.info({ ...result }, "Hepsiburada arka plan senkronizasyonu tamamlandı");
      }
    } catch (err) {
      logger.warn({ err }, "Hepsiburada arka plan senkronizasyonu başarısız");
    }
  };

  // Initial syncs after 10 seconds
  setTimeout(() => {
    runTrendyolSync();
    runHepsiburadaSync();
  }, 10_000);

  // Periodic syncs
  setInterval(runTrendyolSync, SYNC_INTERVAL_MS);
  setInterval(runHepsiburadaSync, SYNC_INTERVAL_MS);
});
