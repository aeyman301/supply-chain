# Supply Chain ERP (PNA Technologies)

A realtime Supply Chain / MRP ERP built with React + Vite + Tailwind, backed by **Google Firebase Realtime Database**. Seeded from the real monthly MRP workbook (`SEP-26_MRP_PLAN_ALL Rev0.xlsx`).

## Features

### Supply Chain
- **Dashboard** — shortage KPIs, demand vs PO arrival chart, shortage by supplier, top shortage list
- **MRP Plan** — computed material requirements: stock + incoming POs − BOM-exploded forecast demand, projected monthly balances, shortage month, MOQ-rounded "plan to order" with one-click **Draft PO** creation
- **Master Items** — part master (prices, MOQ/MPQ, lead times, payment terms)
- **Inventory** — warehouse stock-take records (opening / receiving / issuance / closing)
- **Purchase Orders** — open PO tracking with status flow DRAFT → CONFIRMED → SHIPPED → RECEIVED
- **Purchase Requisitions** — internal requisition workflow
- **Material Requests** — production material issue tracking
- **Forecast** — harness-level FIRM/FC monthly forecast with chart
- **BOM** — component × harness usage matrix (exploded into MRP demand)
- **Suppliers** — derived supplier view with open shortage exposure
- **Import Excel** — drag & drop the monthly workbook; parses all core sheets and replaces cloud data
- **Settings** — plan month, 10-month horizon, buffer weeks, FX rates

### Maintenance
- **Spare Part Status** — spare part inventory with low-stock alerts
- **Machine Downtime** — downtime log import from Excel, monthly summary, 7/30-day filter
- **Maintenance Form** — read-only view of maintenance requests synced from legacy PHP/MySQL

### Production
- **Production Dashboard** — OEE (Availability × Performance × Quality), IPQC defect tracking, downtime integration
- **Import IPQC** — monthly IPQC workbook import (V:\IPQC 2026)

### Accounting
- **Dashboard** — KPIs, aging summary, collection trends
- **Invoices** — full CRUD, PDF upload with OCR extraction (unpdf + tesseract.js), spreadsheet bulk import, multi-select bulk status update
- **Payments** — payment recording with allocation, auto-create on invoice PAID status
- **Customers** — customer master with stats (6 predefined: ASSB, ISUZU, PGMSB, PMSB, PSSB, SMI)
- **Aging Report** — bucketed receivables by customer
- **Reports** — summary exports

### HR
- **Leave Application** — digital form with checkbox leave types, approval chain (Applicant, Relief Person, Approver, Record Verifier), in-app signature pad (canvas) with touch scroll lock, Firebase persistence

### Master Dashboard
- Aggregated KPIs across Supply Chain, Maintenance, Production, Accounting
- Charts: spare part low-stock, machine downtime with date range filter

### OpenWA Config
- WhatsApp API URL + token storage, connection test

### Data model (Firebase RTDB)

| Path            | Content                                             |
| --------------- | --------------------------------------------------- |
| `items`         | master item list (key = PNA part no)                |
| `rawStock`      | raw material stock-take lines per month             |
| `fgStock`       | finished goods stock per month                      |
| `poLines`       | open PO lines w/ status + ETA (drives MRP supply)   |
| `forecasts`     | harness forecast, monthly qty map                   |
| `bom`           | component usage per harness                         |
| `suppliers`     | supplier directory                                  |
| `settings`      | plan month, horizon, buffer, FX                     |
| `maintParts`    | spare part master + stock                           |
| `maintIssues`   | machine downtime log                                |
| `maintRequests` | maintenance requests (mirrored from MySQL)          |
| `prodDaily`     | daily production records                            |
| `prodIpqc`      | IPQC defect records                                 |
| `downtime`      | parsed downtime log rows                            |
| `invoices`      | accounting invoices                                 |
| `leaveApplications` | HR leave applications with approvals & signatures |

## MRP logic (mirrors the workbook)

1. Component monthly demand = Σ (harness forecast × BOM qty-per-harness)
2. Supply = warehouse closing stock (month 0) + open PO qty by ETA month
3. Projected balance rolls forward monthly; first negative month = shortage date
4. Shortage qty = demand + buffer (daily usage × 6 × buffer weeks) − stock − incoming
5. Plan to order = shortage rounded up to MOQ

> The Excel file also remains the system of record for monthly refresh — re-import any time.

## Getting started

```bash
npm install
npm run dev
```

Then either:
1. **Import the workbook** in the UI: *Import Excel* → drop `SEP-26_MRP_PLAN_ALL Rev0.xlsx` → *Replace cloud data*, or
2. **Seed from CLI**:
   ```bash
   npm i -g esbuild
   esbuild scripts/seed.ts --bundle --platform=node --external:firebase --outfile=scripts/seed.mjs
   node scripts/seed.mjs "z:\Aeyman\supply chain\SEP-26_MRP_PLAN_ALL Rev0.xlsx"
   ```

## Build & Deploy

```bash
npx tsc -b --noEmit
powershell -ExecutionPolicy Bypass -File deploy.ps1
```

Production URL: https://pnatech.com.my/supply.chain/

## Tech Stack

- React 18, Vite, TypeScript, Tailwind CSS
- Firebase Realtime Database
- `xlsx` for spreadsheet parsing
- `unpdf` + `tesseract.js` for PDF text extraction & OCR
- Glassmorphism UI (optimized for mobile: blur disabled < 768px, reduced motion)

## Deep Links

- `https://pnatech.com.my/supply.chain/#hr` — Leave Application
- `https://pnatech.com.my/supply.chain/#master` — Master Dashboard
- `https://pnatech.com.my/supply.chain/#accounting` — Accounting Dashboard
- `https://pnatech.com.my/supply.chain/#openwa` — OpenWA Config