import app from "./app";
import { logger } from "./lib/logger";
import { syncTrendyolOrders } from "./routes/trendyol";
import { syncHepsiburadaOrders } from "./routes/hepsiburada";
import { syncAmazonOrders } from "./routes/amazon";
import { syncIkasOrders } from "./routes/ikas";
import { db } from "@workspace/db";
import { usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { hashPassword } from "./middleware/auth";

const ADMIN_EMAIL = "kumrufirat@hotmail.com";

async function ensureAdminUser() {
  try {
    const existing = await db
      .select({ id: usersTable.id })
      .from(usersTable)
      .where(eq(usersTable.email, ADMIN_EMAIL))
      .limit(1);

    if (existing.length === 0) {
      await db.insert(usersTable).values({
        name: "Admin",
        email: ADMIN_EMAIL,
        role: "admin",
        passwordHash: hashPassword("Nak150610*."),
        isActive: true,
      });
      logger.info(`Admin kullanıcı oluşturuldu: ${ADMIN_EMAIL}`);
    }
  } catch (err) {
    logger.warn({ err }, "Admin kullanıcı kontrolü başarısız");
  }
}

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

  ensureAdminUser();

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

  const runAmazonSync = async () => {
    try {
      const result = await syncAmazonOrders(6);
      if (result.synced > 0 || result.skipped > 0) {
        logger.info({ ...result }, "Amazon arka plan senkronizasyonu tamamlandı");
      }
    } catch (err) {
      logger.warn({ err }, "Amazon arka plan senkronizasyonu başarısız");
    }
  };

  const runIkasSync = async () => {
    try {
      const result = await syncIkasOrders(3);
      if (result.synced > 0 || result.skipped > 0) {
        logger.info({ ...result }, "İkas arka plan senkronizasyonu tamamlandı");
      }
    } catch (err) {
      logger.warn({ err }, "İkas arka plan senkronizasyonu başarısız");
    }
  };

  // Initial syncs after 10 seconds
  setTimeout(() => {
    runTrendyolSync();
    runHepsiburadaSync();
    runAmazonSync();
    runIkasSync();
  }, 10_000);

  // Periodic syncs
  setInterval(runTrendyolSync, SYNC_INTERVAL_MS);
  setInterval(runHepsiburadaSync, SYNC_INTERVAL_MS);
  setInterval(runAmazonSync, SYNC_INTERVAL_MS);
  setInterval(runIkasSync, SYNC_INTERVAL_MS);
});
