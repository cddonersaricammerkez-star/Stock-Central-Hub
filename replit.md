# Workspace

## Overview

**EliteStok Yönetim** — A full-stack Turkish inventory management (ERP) web platform built with React + Vite frontend and Express + PostgreSQL backend.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **Frontend**: React + Vite (artifacts/elite-stok), Tailwind CSS, Recharts, lucide-react
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)

## Structure

```text
artifacts-monorepo/
├── artifacts/
│   ├── api-server/         # Express API server
│   └── elite-stok/         # React + Vite frontend (EliteStok platform)
├── lib/
│   ├── api-spec/           # OpenAPI spec + Orval codegen config
│   ├── api-client-react/   # Generated React Query hooks
│   ├── api-zod/            # Generated Zod schemas from OpenAPI
│   └── db/                 # Drizzle ORM schema + DB connection
├── scripts/                # Utility scripts
├── pnpm-workspace.yaml
├── tsconfig.base.json
├── tsconfig.json
└── package.json
```

## EliteStok Platform Modules

### Sidebar Navigation
1. **Dashboard** — Summary stats (total products, critical stock, warehouses, pending orders), monthly movement chart, platform distribution chart
2. **Stok Yönetimi** (Stock Management) — collapsible submenu:
   - Stok Kartları — Product list with search, filters, CRUD, platform codes
   - Stok Girişleri — Stock-in movements
   - Stok Çıkışları — Stock-out movements
   - Stok Envanteri — Current inventory per warehouse
   - Kritik Stok Listesi — Products below critical level
3. **Depo Yönetimi** — Warehouse CRUD (name, code, city, capacity)
4. **Sipariş Yönetimi** — Orders from Trendyol/Hepsiburada/Amazon/TSoft/Manual, status management; İrsaliyeler (shipment receipts); Faturalar (invoices)
5. **Raporlar** — Analytics reports
6. **Tanımlar** (Definitions) — collapsible submenu:
   - Kategoriler — Product categories
   - Tedarikçiler — Suppliers

### Platform Integrations
Each product (Stok Kartı) stores platform-specific codes for:
- **Trendyol** (orange badge)
- **Hepsiburada** (red badge)
- **Amazon** (yellow badge)
- **TSoft** (blue badge)

## Database Schema Tables

- `categories` — Product categories
- `suppliers` — Suppliers
- `warehouses` — Warehouses
- `products` — Stock cards (SKU, name, prices, critical level)
- `platform_codes` — Per-product platform codes (trendyol/hepsiburada/amazon/tsoft)
- `warehouse_stock` — Current stock quantity per product per warehouse
- `stock_movements` — Giriş/Çıkış movements with platform source
- `orders` + `order_items` — Orders from different platforms
- `product_images` — Product photo storage with GCS paths, sort order, and primary flag

## API Endpoints

All routes prefixed with `/api`:
- `GET /healthz`
- `GET /dashboard/stats`
- `GET/POST /products` + `GET/PUT/DELETE /products/:id`
- `GET/POST /products/:id/platform-codes`
- `GET /products/:id/images` — List product images (sorted by sortOrder)
- `POST /products/:id/images/upload-url` — Get presigned GCS PUT URL for `publish/{sku}/{ts}.{ext}`
- `POST /products/:id/images` — Save image metadata after upload
- `PUT /products/:id/images/reorder` — Update sort order + primary flag
- `DELETE /products/:id/images/:imageId` — Delete image (GCS + DB)
- `PUT /products/:id/images/:imageId/primary` — Set primary image
- `GET /storage/objects/*` — Serve uploaded objects from GCS
- `GET /storage/public-objects/*` — Serve public assets
- `GET/POST /stock-movements` + `GET /stock-movements/:id`
- `GET /inventory`
- `GET /critical-stock`
- `GET/POST /warehouses` + `GET/PUT/DELETE /warehouses/:id`
- `GET/POST /orders` + `GET/PUT /orders/:id`
- `GET/POST /categories` + `PUT/DELETE /categories/:id`
- `GET/POST /suppliers` + `PUT/DELETE /suppliers/:id`

## Development

- `pnpm --filter @workspace/api-server run dev` — API server (port from env)
- `pnpm --filter @workspace/elite-stok run dev` — Frontend dev server
- `pnpm --filter @workspace/db run push` — Push DB schema
- `pnpm --filter @workspace/api-spec run codegen` — Regenerate API client/Zod schemas
