# 📦 ShipTrack CRM

A full-featured **Shipment Tracking CRM** built with Hono + Cloudflare Pages + D1 SQLite.
Track shipments from creation to delivery with real-time status updates, analytics, notifications, and more.

## 🌐 Live URLs
- **App**: http://localhost:3000 (sandbox) 
- **GitHub**: https://github.com/arunthakur09/Shipment-tracking

## ✅ Features

### Core
- 📊 **Dashboard** — KPI cards, monthly chart, status donut, carrier performance, recent activity, overdue alerts
- 📦 **Shipments** — Full CRUD with auto-generated tracking numbers
- 👥 **Customers** — Customer management linked to shipments
- 🔍 **Track Package** — Visual progress tracker + full event timeline
- 📈 **Analytics** — Carrier delivery rate, service type distribution, monthly trends, KPI metrics
- ❓ **Help & Guide** — Interactive step-by-step usage instructions

### Advanced
- ⭐ **Priority Flags** — Low / Medium / High / Urgent (auto-sorted)
- 🍷 **Fragile Flag** — Mark fragile packages visually
- 💰 **Insurance Value** — Record package insurance
- 🔢 **Reference Numbers** — Internal reference tracking
- ✅ **Bulk Actions** — Select multiple shipments → bulk status update or bulk delete
- 📤 **Export CSV** — Download shipments or customers as spreadsheet
- 🖨️ **Print Shipping Label** — Clean printable label with all shipment info
- 🔔 **Notifications** — Bell icon with unread badge, auto-generated on key events
- 🔎 **Advanced Filters** — Filter by carrier, priority, date range
- 🔄 **Status Timeline** — Every status change is recorded with location + timestamp
- ⚠️ **Overdue Alerts** — Red banner when shipments are past estimated delivery
- ⌨️ **Keyboard Shortcuts** — `N` new, `/` search, `GD/GS/GC/GA/GH` navigate, `Esc` close

## 🗃️ Data Models

### Shipments
| Field | Type | Description |
|-------|------|-------------|
| tracking_number | TEXT | Auto-generated unique ID (e.g. TRK-123456) |
| customer_id | INTEGER | FK → customers |
| origin / destination | TEXT | City, State |
| carrier | TEXT | FedEx, UPS, DHL, USPS, etc. |
| service_type | TEXT | standard, express, overnight, economy |
| status | TEXT | pending → processing → in_transit → out_for_delivery → delivered |
| priority | TEXT | low, medium, high, urgent |
| weight | REAL | Package weight in kg |
| is_fragile | INTEGER | 0/1 flag |
| insurance_value | REAL | Dollar value |
| reference_number | TEXT | Internal reference |
| estimated_delivery | DATETIME | Expected delivery date |
| actual_delivery | DATETIME | Auto-set when status = delivered |

### Shipment Events (Timeline)
Each status update logs: status, location, description, timestamp

### Customers
name, email, phone, company, address

### Notifications
type (success/error/info/warning), title, message, is_read, shipment_id

## 🚀 Tech Stack
- **Backend**: Hono v4 + TypeScript
- **Runtime**: Cloudflare Workers / Pages
- **Database**: Cloudflare D1 (SQLite)
- **Frontend**: Vanilla JS + Tailwind CSS CDN
- **Charts**: Chart.js
- **HTTP**: Axios
- **Build**: Vite + @hono/vite-build

## 📁 Project Structure
```
webapp/
├── src/
│   ├── index.tsx           # Main app + full SPA HTML
│   └── routes/
│       ├── shipments.ts    # All shipment API routes
│       └── customers.ts    # Customer CRUD routes
├── migrations/
│   ├── 0001_initial_schema.sql
│   └── 0002_add_priority_and_analytics.sql
├── seed.sql                # Initial data
├── seed2.sql               # Priority + notification data
├── ecosystem.config.cjs    # PM2 config
├── wrangler.jsonc          # Cloudflare config
└── package.json
```

## 🛠️ API Endpoints

### Shipments
| Method | Path | Description |
|--------|------|-------------|
| GET | /api/shipments | List all (supports ?status, ?search, ?carrier, ?priority, ?from_date, ?to_date) |
| POST | /api/shipments | Create shipment |
| GET | /api/shipments/:id | Get shipment + events |
| PUT | /api/shipments/:id | Update shipment |
| PATCH | /api/shipments/:id/status | Update status + log event |
| DELETE | /api/shipments/:id | Delete shipment |
| GET | /api/shipments/stats/summary | Dashboard stats |
| GET | /api/shipments/analytics | Analytics data |
| POST | /api/shipments/bulk/status | Bulk status update |
| POST | /api/shipments/bulk/delete | Bulk delete |
| GET | /api/shipments/notifications/all | Get notifications |
| PATCH | /api/shipments/notifications/read | Mark notifications read |

### Customers
| Method | Path | Description |
|--------|------|-------------|
| GET | /api/customers | List all |
| POST | /api/customers | Create |
| GET | /api/customers/:id | Get one |
| PUT | /api/customers/:id | Update |
| DELETE | /api/customers/:id | Delete |

## 🔧 Development

```bash
# Install dependencies
npm install

# Apply migrations
npm run db:migrate:local

# Seed database
npm run db:seed

# Build
npm run build

# Start (PM2)
pm2 start ecosystem.config.cjs

# Reset database
npm run db:reset
```

## 📦 Deployment (Cloudflare Pages)

```bash
# Create D1 database
npx wrangler d1 create webapp-production

# Update database_id in wrangler.jsonc

# Apply migrations to production
npm run db:migrate:prod

# Build & deploy
npm run deploy
```

## 📅 Last Updated
March 2026
