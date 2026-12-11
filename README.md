<!--
# Project: QR Restaurant SaaS

I want to build a modern, multi-restaurant QR-based ordering and management platform.

## Project Description

The main entry point of the application will be a QR code.

Every restaurant registered on our platform will receive its own unique QR code. Customers can scan the QR code using their smartphone camera and directly open that restaurant's digital menu without installing any application.

Customers will be able to:
- Browse the restaurant's digital menu.
- View food items, images, descriptions, and prices.
- Add items to their cart.
- Place food orders.
- Make online payments or choose cash payment.
- Track their orders in real time.
- View their bills and order history.

Orders will automatically appear on the restaurant's Kitchen Dashboard, where staff can accept orders, prepare food, and update order statuses.

Each restaurant will also have its own Admin Dashboard to manage menus, food items, tables, QR codes, staff, orders, and sales.

The platform will have a Super Admin Dashboard to manage all registered restaurants.

**Important:** This must be a multi-tenant SaaS platform. Multiple restaurants will use the same application and backend, but each restaurant's data must remain completely separate.

QR codes will be dynamic, so restaurant owners can update their menus without generating new QR codes.

## Technology Stack

**Frontend:**
- Next.js (App Router)
- React
- TypeScript
- Tailwind CSS
- shadcn/ui

**Backend & Database:**
- Supabase
- PostgreSQL
- Supabase Authentication
- Supabase Realtime
- Supabase Storage

**Payments:**
- Razorpay

**Additional Technologies:**
- qrcode (QR generation)
- React Hook Form
- Zod
- Recharts
- Playwright

**Deployment:**
- GitHub
- Vercel
- Supabase

## Development Instruction

First understand this project and its requirements.

Use the above technology stack and recommend a clean, scalable architecture.
 impoirtant point add this prompt in the readme file as it is in comments format and i am telling u this in staring of the proiject add each and evry thing in the readme file how to start the project so that if i open the project after 2 months i am able to start it without any complecations 
-->

# QR Restaurant SaaS (`QR_AS_A_WAITER`)

A multi-tenant QR-based restaurant ordering, kitchen display, and management SaaS platform built with Next.js (App Router), Supabase, Tailwind CSS, shadcn/ui, and Razorpay.

> **Current Project Status:** Full Next.js 16 + Supabase + Razorpay SaaS platform implemented! Follow **Section 4 (Quick Start Guide)** to start locally, or **Section 6** to apply the SQL schema (`supabase/migrations/0001_initial_schema.sql`) and seed data (`supabase/seed.sql`) to your Supabase project.

---

## Table of Contents

1. [Core Architecture Overview](#1-core-architecture-overview)
2. [Tech Stack](#2-tech-stack)
3. [First-Time Project Setup (If Not Yet Scaffolded)](#3-first-time-project-setup-if-not-yet-scaffolded)
4. [Quick Start Guide (Resuming After 2+ Months)](#4-quick-start-guide-resuming-after-2-months)
5. [Environment Variables Reference](#5-environment-variables-reference)
6. [Supabase Setup (Database, RLS, Auth, Realtime, Storage)](#6-supabase-setup-database-rls-auth-realtime-storage)
7. [Razorpay Setup (Online Payments & Webhooks)](#7-razorpay-setup-online-payments--webhooks)
8. [Application URLs & User Roles](#8-application-urls--user-roles)
9. [Running Tests (Playwright)](#9-running-tests-playwright)
10. [Deployment Guide (GitHub + Vercel + Supabase)](#10-deployment-guide-github--vercel--supabase)
11. [Troubleshooting](#11-troubleshooting)

---

## 1. Core Architecture Overview

### Multi-Tenancy & Data Isolation
- **Shared Database, Strict Row-Level Isolation:** Every tenant-owned table (`categories`, `menu_items`, `restaurant_tables`, `restaurant_staff`, `orders`, `order_items`, `payments`) carries a non-null `restaurant_id` foreign key referencing `restaurants(id)`.
- **PostgreSQL Row Level Security (RLS):** Isolation is enforced at the database layer — never solely in UI code. Helper SQL functions inspect `auth.uid()` against `restaurant_staff` and `platform_admins` (or JWT custom claims) so staff/admins of Restaurant A can never read or mutate Restaurant B's rows.
- **Public Customer Access Without Login:** Customers scanning a QR code do not need an account. Public read access is restricted to active restaurants and available menu items, while order placement, payment verification, and guest order tracking go through validated Next.js Route Handlers / Server Actions using signed table/order tokens or anonymous guest session IDs.

### Dynamic QR Code Design
- Each restaurant gets a stable `slug` (and each table gets a stable `table_code` or opaque `qr_token`).
- The QR code encodes a **stable URL**, e.g.:
  - Restaurant-wide: `https://<your-domain>/r/<restaurant-slug>`
  - Table-specific: `https://<your-domain>/r/<restaurant-slug>?table=<table-code>`
- Because the QR encodes only the route (not menu data), owners can freely edit prices, images, categories, and availability in the Admin Dashboard without ever regenerating printed QR codes.

### Project Folder Structure (Next.js 16 App Router)
```text
src/
├── proxy.ts                     # Next.js 16 Proxy: refreshes Supabase SSR cookies & guards staff routes
├── app/
│   ├── page.tsx                 # SaaS Landing Page & demo tenant entry links
│   ├── login/                   # Staff & Owner Sign In / Sign Up
│   ├── onboarding/              # New Restaurant Tenant Registration
│   ├── r/[slug]/
│   │   ├── page.tsx             # Public Dynamic QR Menu, Cart & Checkout (Cash / Razorpay)
│   │   └── orders/
│   │       ├── page.tsx         # Customer Order History & Bills
│   │       └── [orderId]/       # Live Order Tracker & Printable Tax Invoice
│   ├── kitchen/                 # Kitchen Display System (KDS) - Realtime order board
│   ├── admin/                   # Restaurant Admin Dashboard (menus, tables, QR, staff, Recharts)
│   ├── super-admin/             # Platform Super Admin Dashboard (all restaurants)
│   └── api/
│       ├── onboarding/          # Create restaurant tenant + owner link
│       ├── orders/              # Guest order creation & order lookup/history
│       ├── staff/orders/[id]/   # Kitchen/Admin order status & cash collection
│       ├── admin/               # Categories, menu items, tables, staff, settings CRUD
│       ├── super-admin/         # Tenant status activation / suspension
│       └── payments/razorpay/   # order, verify (HMAC), and webhook handlers
├── components/
│   ├── ui/                      # Button, Card, Badge, Input primitives
│   ├── customer/                # Menu client, live order tracker, order history
│   ├── kitchen/                 # Realtime KDS order cards & status controls
│   ├── admin/                   # Menu CRUD, QR generator/downloader, Recharts analytics
│   └── super-admin/             # Tenant approval & suspension table
└── lib/
    ├── supabase/                # Browser, Server, Admin clients + env helpers
    ├── auth/                    # HMAC-signed guest sessions & staff/super-admin guards
    ├── validations/             # Zod schemas
    └── razorpay.ts              # Razorpay SDK & HMAC signature verification
supabase/
├── migrations/0001_initial_schema.sql  # Full multi-tenant schema, RLS, Realtime & Storage
└── seed.sql                            # Two sample tenants: spice-garden & urban-bistro
tests/
└── qr-menu.spec.ts              # Playwright E2E tests
```

### Order & Payment Lifecycle
```text
Customer Cart -> Server validates prices from DB -> Order created (status: pending_payment | placed)
   ├── Cash Payment     -> Order goes straight to Kitchen (`placed`, payment_status: `pending_cash`)
   └── Razorpay Online  -> Create Razorpay Order -> Checkout Modal -> Verify Signature + Webhook (`paid`) -> Kitchen (`placed`)

Kitchen Dashboard (Supabase Realtime subscription filtered by `restaurant_id`):
   placed -> accepted -> preparing -> ready -> served (or cancelled)
```

---

## 2. Tech Stack

- **Frontend:** Next.js (App Router), React, TypeScript, Tailwind CSS, shadcn/ui
- **Forms & Validation:** React Hook Form, Zod
- **Charts & QR:** Recharts, `qrcode`
- **Backend & Database:** Supabase (PostgreSQL, Auth, Realtime, Storage)
- **Payments:** Razorpay
- **Testing:** Playwright
- **Hosting:** GitHub, Vercel, Supabase

---

## 3. First-Time Project Setup (If Not Yet Scaffolded)

If `package.json` does not exist yet in this folder, initialize the project with:

```powershell
# 1. Scaffold Next.js with TypeScript, Tailwind, App Router, and src/ directory
npx create-next-app@latest . --typescript --tailwind --eslint --app --src-dir --import-alias "@/*"

# 2. Initialize shadcn/ui
npx shadcn@latest init

# 3. Install core dependencies
npm install @supabase/supabase-js @supabase/ssr razorpay qrcode react-hook-form @hookform/resolvers zod recharts lucide-react
npm install -D @types/qrcode

# 4. Install Playwright for end-to-end testing
npm install -D @playwright/test
npx playwright install
```

---

## 4. Quick Start Guide (Resuming After 2+ Months)

Follow these exact steps whenever you reopen this project:

### Prerequisites
- **Node.js** `v20+` (LTS recommended) — check with `node -v`
- **npm** `v10+` — check with `npm -v`
- **Git** — check with `git --version`
- **Supabase account** (or local Docker + Supabase CLI if running locally)
- **Razorpay account** (Test Mode keys are sufficient for local development)

### Step-by-Step Startup (Windows PowerShell)

```powershell
# 1. Navigate to the project folder
cd C:\Users\lenovo\Desktop\QR_AS_A_WAITER

# 2. Install dependencies (safe to re-run after pulling or switching machines)
npm install

# 3. Verify your environment file exists
# If .env.local is missing, copy .env.example (or create .env.local from Section 5)
if (-not (Test-Path ".env.local")) { Copy-Item ".env.example" ".env.local" }

# 4. Start the Next.js development server
npm run dev
```

Open your browser at **http://localhost:3000**.

### Optional: Start Local Supabase (If Using Supabase CLI Instead of Hosted Cloud)
```powershell
npx supabase start
npx supabase db reset   # Applies migrations and seed.sql
```
*(If using a hosted Supabase project, skip `npx supabase start` and simply ensure `.env.local` points to your Supabase project URL and keys.)*

---

## 5. Environment Variables Reference

Create a `.env.local` file in the project root (never commit `.env.local` to Git):

```env
# --- App ---
NEXT_PUBLIC_APP_URL=http://localhost:3000

# --- Supabase ---
# Found in: Supabase Dashboard -> Project Settings -> API Keys (supports Publishable or Anon key)
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_xxxxxxxxxxxxx
# Optional legacy alias:
# NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
# SERVER-ONLY! Never prefix with NEXT_PUBLIC_
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key

# --- Razorpay ---
# Found in: Razorpay Dashboard -> Account & Settings -> API Keys (use Test Mode locally)
NEXT_PUBLIC_RAZORPAY_KEY_ID=rzp_test_xxxxxxxxxxxxx
RAZORPAY_KEY_ID=rzp_test_xxxxxxxxxxxxx
RAZORPAY_KEY_SECRET=your-razorpay-key-secret
# Found in: Razorpay Dashboard -> Webhooks (for signature verification)
RAZORPAY_WEBHOOK_SECRET=your-razorpay-webhook-secret
```

---

## 6. Supabase Setup (Database, RLS, Auth, Realtime, Storage)

When setting up a fresh Supabase project or verifying an existing one:

1. **Database Schema & RLS:**
   - Apply all SQL files in `supabase/migrations/` via Supabase CLI (`npx supabase db push`) or the Supabase SQL Editor.
   - Verify RLS is **enabled** on every table.
2. **Authentication:**
   - In **Authentication -> URL Configuration**, set:
     - **Site URL:** `http://localhost:3000` (update to Vercel URL in production)
     - **Redirect URLs:** `http://localhost:3000/**` and `https://your-production-domain.vercel.app/**`
3. **Realtime:**
   - Ensure the `orders` (and optionally `order_items`) tables are added to the `supabase_realtime` publication so the Kitchen Dashboard and Customer Order Tracker receive live updates without polling.
4. **Storage:**
   - Create a public bucket named `menu-images` (for food item photos and restaurant logos).
   - Restrict upload/delete policies to authenticated staff/admins belonging to the matching `restaurant_id` folder path (`<restaurant_id>/<filename>`).

---

## 7. Razorpay Setup (Online Payments & Webhooks)

1. Log in to the [Razorpay Dashboard](https://dashboard.razorpay.com/) and switch to **Test Mode**.
2. Generate Test API keys (`rzp_test_...` + secret) and put them in `.env.local`.
3. **Why both Client Verify and Webhook?**
   - After payment in the browser, `/api/payments/razorpay/verify` validates the HMAC SHA-256 signature immediately for fast UX.
   - `/api/payments/razorpay/webhook` handles `payment.captured` / `order.paid` asynchronously as the source of truth in case the customer closes the browser before returning.
4. **Testing Webhooks Locally:**
   - Expose port `3000` using a tunnel (e.g., `npx cloudflared tunnel --url http://localhost:3000` or `ngrok http 3000`).
   - Register `<tunnel-url>/api/payments/razorpay/webhook` in Razorpay Test Webhooks and copy the webhook secret into `RAZORPAY_WEBHOOK_SECRET`.

---

## 8. Application URLs & User Roles

| Role | Route | Auth Required? | Purpose |
| :--- | :--- | :--- | :--- |
| **Customer** | `/r/[slug]?table=[code]` | No (Guest session) | Scan QR, browse menu, cart, checkout (Cash/Razorpay), live order tracker, bill |
| **Kitchen Staff** | `/kitchen` | Yes (`kitchen` / `admin`) | Live KDS board: accept, prepare, mark ready/served |
| **Restaurant Admin** | `/admin` | Yes (`admin` / `owner`) | Manage menu, categories, food images, tables, dynamic QR codes, staff, orders, Recharts analytics |
| **Super Admin** | `/super-admin` | Yes (`super_admin`) | Platform-wide management of all registered restaurants, status, and metrics |

---

## 9. Running Tests (Playwright)

```powershell
# Run all end-to-end tests headlessly
npx playwright test

# Run with interactive Playwright UI
npx playwright test --ui

# View last HTML test report
npx playwright show-report
```

> Make sure `.env.local` is configured and test seed data is loaded before running E2E flows.

---

## 10. Deployment Guide (GitHub + Vercel + Supabase)

1. **Push to GitHub:**
   ```powershell
   git add .
   git commit -m "chore: update project"
   git push origin main
   ```
2. **Deploy on Vercel:**
   - Import the GitHub repository in Vercel.
   - Add all environment variables from Section 5 in **Vercel Project Settings -> Environment Variables** (set `NEXT_PUBLIC_APP_URL` to your `https://...` Vercel/custom domain).
3. **Update Supabase & Razorpay URLs:**
   - Add the production Vercel domain to Supabase **Authentication -> Redirect URLs**.
   - Add `https://your-domain/api/payments/razorpay/webhook` to Razorpay Webhooks.

---

## 11. Troubleshooting

- **`NEXT_PUBLIC_*` env changes not picked up:** Stop `npm run dev` (`Ctrl+C`), delete `.next` (`Remove-Item -Recurse -Force .next`), and restart `npm run dev`.
- **Menu loads empty or orders fail with `401`/`403`:** Check Supabase RLS policies for anonymous customer reads on `restaurants`/`menu_items` and verify `SUPABASE_SERVICE_ROLE_KEY` is set on the server.
- **Kitchen Dashboard not updating live:** Confirm `orders` is added to the `supabase_realtime` publication in Supabase and your browser subscription filters by `restaurant_id`.
- **Razorpay signature verification fails:** Ensure `RAZORPAY_KEY_SECRET` (for checkout verify) and `RAZORPAY_WEBHOOK_SECRET` (for webhook) are not swapped and match Test vs Live mode.
- **Playwright fails with missing browsers:** Run `npx playwright install`.
