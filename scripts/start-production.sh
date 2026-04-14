#!/bin/bash
set -e
echo "[EliteStok] Running database schema sync..."
pnpm --filter @workspace/db run push-force
echo "[EliteStok] Schema sync complete. Starting server..."
node --enable-source-maps artifacts/api-server/dist/index.mjs
