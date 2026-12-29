# Ethiomereb

**Digital products. Fair pay. Protected by escrow.**

A trusted marketplace for Ethiopia. Ethiomereb lets Ethiopian creators and studios sell digital downloads, fixed-scope service packs, website packs and preorders — with manual Telebirr / CBE Birr / bank-transfer payments, escrow protection, 7-day buyer dispute windows, admin moderation, seller KYC and weekly payouts.

Built with **Next.js 15 (App Router)**, **React 19**, **TypeScript**, **Tailwind CSS 3**, **Prisma 6 + MySQL**, **Zod** and **decimal.js**.

---

## Quick start

```bash
# 1. Install dependencies (also runs `prisma generate`)
npm install

# 2. Create your env file and fill in the values
copy .env.example .env.local      # Windows
cp .env.example .env.local        # macOS / Linux

# 3. Create the MySQL database (utf8mb4), then push the schema
#    CREATE DATABASE ethiomereb CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
npx prisma migrate dev --name init   # or: npx prisma db push

# 4. Seed categories, public payment config and the first admin account
npm run db:seed

# 5. Start the dev server
npm run dev
```

Open <http://localhost:3000>. Sign in at `/login` with the seeded admin (`SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` from your env file) and open `/admin`.

> **No database?** Pages, layouts and API routes that touch the database export `dynamic = "force-dynamic"`, and `npm run build` does not require a live database. Only `src/app/api/health` and real DB-backed pages need MySQL at runtime.

### Scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run build` / `npm start` | Production build / server |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run prisma:validate` | Validate `prisma/schema.prisma` |
| `npm run prisma:generate` | Regenerate the Prisma client |
| `npm run prisma:migrate` | Create/apply dev migrations |
| `npm run prisma:deploy` | Apply migrations in production |
| `npm run db:seed` | Idempotent seed (categories, admin, payment config) |
| `npm run db:reset` | Reset the database and re-run migrations + seed |
| `npm run prisma:studio` | Browse data in Prisma Studio |

---

## Environment variables

Everything is documented in [`.env.example`](.env.example). Key variables:

| Variable | Required | Notes |
| --- | --- | --- |
| `APP_URL` | prod | Public base URL, e.g. `https://ethiomereb.et` |
| `DATABASE_URL` | yes | MySQL 8+ connection string (`utf8mb4`) |
| `AUTH_SECRET` | prod | ≥ 32 random chars. Used to sign the httpOnly JWT session cookie. A dev fallback is used only when `NODE_ENV !== "production"`. |
| `SESSION_COOKIE_NAME`, `SESSION_TTL_DAYS` | no | Defaults `ethiomereb_session`, `14` |
| `STORAGE_DRIVER` | no | `local` (default), `s3` or `vercel-blob` |
| `BLOB_READ_WRITE_TOKEN` | with `vercel-blob` | Read/write token of a **private** Vercel Blob store |
| `STORAGE_LOCAL_DIR` | no | Default `.storage/private` — **never** inside `public/` |
| `STORAGE_MAX_UPLOAD_MB` | no | Global upload ceiling (default `200`) |
| `STORAGE_S3_*`, `STORAGE_SIGNED_URL_TTL_SECONDS` | with `s3` | Endpoint, region, bucket, keys, path-style flag, presigned URL TTL |
| `PAYMENT_WEBHOOK_SECRET` | when webhooks enabled | HMAC secret for future automated payment providers |
| `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` / `SEED_ADMIN_NAME` | seed only | First admin account (change the default password!) |

No `.env` file is committed. `.gitignore` excludes `.env`, `.env*.local` and `.storage/`.

---

## Marketplace rules (single source of truth)

All frozen business rules live in [`src/config/marketplace.ts`](src/config/marketplace.ts) (`MARKETPLACE_RULES`). Change a rule there and every service, page and policy reads it automatically.

| Rule | Value |
| --- | --- |
| Standard commission | **12%** of the seller's line total |
| New-seller commission | **8%** for the first **90 days** after seller approval |
| Commission bearer | Seller — buyers pay the listed price, no buyer-side platform fee |
| Listing fee | **ETB 0** (free to list) |
| Minimum product price | **ETB 49** |
| Payout schedule | **Weekly** batches, minimum **ETB 500**, one request in flight per seller |
| KYC required at | Lifetime released sales **≥ ETB 5,000** **OR** the **3rd** payout request (whichever comes first) |
| Escrow dispute window | **7 days** after the whole order is delivered; auto-release eligible afterwards if no dispute |

Brand tokens (`#059669`, `#047857`, `#d1fae5`, `#f59e0b`, `#dc2626`, `#d4a017`) are defined in `src/config/marketplace.ts` and mirrored as CSS variables in `src/app/globals.css` / `tailwind.config.ts`.

Money is stored and computed with **decimal.js** (`src/lib/utils/money.ts`) — never floating point. DTO amounts are fixed 2-decimal strings.

---

## How the marketplace works

### Manual payment + escrow flow (MVP)

1. **Buyer checks out** → order is created in `AWAITING_PAYMENT`.
2. **Buyer pays manually** (Telebirr, CBE Birr or bank transfer) using the public instructions in `PlatformConfig`, then submits the transaction reference + receipt image/PDF (`PAYMENT_RECEIPT` upload). Order → `PAYMENT_UNDER_REVIEW`.
3. **Admin verifies** the proof in `/admin/payments`:
   - **Approve** → payment recorded, funds held in **escrow**, order → `PAID_IN_ESCROW`, digital downloads unlock immediately, seller notified via their sales queue.
   - **Reject** with a reason → order → `PAYMENT_REJECTED`; the buyer can resubmit a new proof (new attempt).
4. **Fulfilment**:
   - `DIGITAL_DOWNLOAD`: unlocked automatically once payment is approved.
   - `SERVICE_PACK`, `WEBSITE_PACK`, `PREORDER`: seller delivers files + note in `/seller-dashboard/orders` and marks the item delivered. When every item is delivered the order → `DELIVERED` and the 7-day dispute window starts.
5. **Buyer confirms** (order → `COMPLETED`, escrow released to seller's available balance less commission) **or opens a dispute** within 7 days (escrow frozen, order → `DISPUTED`).
6. **Auto-release**: if the buyer neither confirms nor disputes within 7 days, the order becomes release-eligible; an admin runs auto-release from `/admin` or releases manually from the order page.
7. **Disputes** are resolved in `/admin/disputes`: refund the buyer (escrow refunded, seller pending earnings reversed) or release to the seller.
8. **Seller requests a payout** from their available balance (`/seller-dashboard/payouts`). Minimum ETB 500, one open request at a time, KYC gate at ETB 5,000 lifetime sales or the 3rd payout. Admin approves → marks paid with a transfer reference in `/admin/payouts`.

Every sensitive action writes an append-only **AuditLog** entry (plus an **OrderEvent** where relevant) inside the service transaction.

### Roles & areas

- **Public storefront** — `/`, `/catalog`, `/category/[slug]`, `/product/[slug]`, `/seller/[id]`, `/diaspora`, `/campaigns`, `/pricing`, `/seller-guide`, `/help`, `/contact`, `/become-seller`, `/login`, `/register`, and legal pages `/legal/terms`, `/legal/privacy`, `/legal/refund`, `/legal/seller-terms`.
- **Buyer** (`/orders`, `/orders/[id]`, `/checkout`, `/cart`, `/wishlist`, `/downloads`, `/profile`): manual payment submission, escrow stepper, order confirmation, disputes, reviews, downloads, reports, seller application.
- **Seller** (`/seller-dashboard`, `/products`, `/orders`, `/payouts`, `/verification`): product CRUD with draft/submit-for-review workflow, sales & delivery, KYC submission, payout requests and earnings ledger.
- **Admin** (`/admin`): payment queue, product moderation, seller applications & KYC, orders & escrow release, dispute resolution, weekly payouts, reports, users, analytics, audit logs.

Accounts are single-role (`BUYER`, `SELLER`, `ADMIN`). Approving a seller application promotes the user to `SELLER`. Sessions are re-read from the database on every request, so role changes and suspensions take effect immediately.

---

## Storage & file access

Uploads are **private** by default. The browser calls `POST /api/upload` (multipart `file` + `purpose`) and receives `{ file: UploadedFileRef }`; the returned `fileId` is attached to the relevant record. Files are never placed in `public/`.

- **Local driver** (`STORAGE_DRIVER=local`): objects are written to `STORAGE_LOCAL_DIR` (default `.storage/private`, git-ignored) and streamed by the download route.
- **S3-compatible driver** (`STORAGE_DRIVER=s3`): works with AWS S3, Cloudflare R2, MinIO, etc. The download route redirects to a short-lived presigned URL.
- **Vercel Blob driver** (`STORAGE_DRIVER=vercel-blob`): a private Vercel Blob store. Files are streamed by the download route; blob URLs never reach the browser.

Access control lives in `GET /api/downloads/[fileId]`:

| Purpose | Who can download |
| --- | --- |
| `PRODUCT_FILE` | Admin, uploader, the owning seller, buyers with a funded order item for that product |
| `ORDER_DELIVERABLE` | Admin, uploader, the owning seller, the buyer of the funded order item |
| `PAYMENT_RECEIPT` | Admin, uploader, the buyer who owns the order |
| `KYC_DOCUMENT` | Admin, uploader, the owning seller |
| `DISPUTE_EVIDENCE` | Admin, uploader, the buyer who owns the order |

Buyer downloads of purchased content (`PRODUCT_FILE`, `ORDER_DELIVERABLE`) are recorded in `DownloadLog`. `?inline=1` renders only safe MIME types (`image/jpeg`, `image/png`, `image/webp`, `image/gif`, `application/pdf`) inline; everything else is forced to download (`Content-Disposition: attachment`). Responses send `Cache-Control: private, no-store` and `X-Content-Type-Options: nosniff`.

Per-purpose size and type limits are enforced in `UPLOAD_RULES` (`src/config/marketplace.ts`).

---

## API routes

| Route | Description |
| --- | --- |
| `GET /api/health` | Liveness/readiness probe: `200 { status: "ok", database: "up" }` or `503 { status: "degraded", database: "down" }`. `Cache-Control: no-store`. |
| `POST /api/upload` | Authenticated multipart upload (`file`, `purpose`). Role-checked, type/size validated, returns `201 { file }`. |
| `GET /api/downloads/[fileId]` | Authenticated, authorisation-checked private file download / inline preview (`?inline=1`). |
| `POST /api/webhooks/payments` | Placeholder for automated payment webhooks. Returns `501` while `FEATURE_FLAGS.automatedPayments.enabled` is `false` and performs no database writes. |

---

## Feature flags & future placeholders

Capabilities that are **architected but intentionally not implemented** live behind [`src/config/feature-flags.ts`](src/config/feature-flags.ts) (`FEATURE_FLAGS`, all `enabled: false`) with schema and route extension points already in place:

- **Automated payments** (`Chapa`, `Telebirr Auto`, `Stripe`) — `PaymentMethod` values, `Payment.providerPaymentId`, `PaymentWebhookEvent` table, `/api/webhooks/payments` route (HMAC-SHA256 verification stub against `PAYMENT_WEBHOOK_SECRET`).
- **Ethiomereb Plus / Pro memberships** — `User.membershipTier`, `membershipExpiresAt`, `MembershipTier` enum.
- **Localisation (i18n)** — English, Amharic, Afaan Oromoo, Tigrinya (`LOCALES`, `User.locale`).
- **Print-on-demand** — `OrderItem.printOnDemandStatus`, `PrintOnDemandStatus` enum.
- **FAQ chatbot** — public policy/FAQ pages act as the grounding corpus.

Do not flip a flag until its provider-specific logic is implemented and tested.

---

## Project structure

```
prisma/
  schema.prisma          MySQL schema (users, sellers, catalog, orders, escrow, payouts, trust, audit)
  seed.ts                Idempotent seed: admin, primary categories, public PlatformConfig
src/
  app/
    (storefront)/        Public pages (home, catalog, product, seller store, legal, auth, …)
    (buyer)/             Buyer dashboard
    (seller)/            Seller dashboard (guarded by requireSeller)
    (admin)/             Admin console (guarded by requireRole("ADMIN"))
    api/                 health, upload, downloads/[fileId], webhooks/payments
  actions/               Server Actions ("use server") for auth, checkout, buyer, seller, admin
  components/            ui primitives, shared widgets, storefront / buyer / seller / admin / auth
  config/                marketplace rules, categories, feature flags, navigation
  lib/                   auth (JWT + guards), db (Prisma singleton), storage, validators, utils (money, badges, catalog)
  server/
    services/            Domain logic: auth, catalog, order, payment-manual, escrow, payout, dispute, audit
    queries/             Read models for catalog, buyer, seller, admin
  types/                 Shared DTOs and view types
```

### Security notes

- Passwords hashed with bcrypt; sessions are httpOnly, `SameSite=Lax`, `Secure` in production JWT cookies.
- Every Server Action re-checks the session role, ownership and inputs with Zod — UI guards are UX only.
- Service-layer checks enforce escrow state transitions, payout/KYC gates, quantity and price limits.
- File access is deny-by-default and ownership-checked; storage keys are unguessable UUID paths.
- Suspended users lose access immediately on their next request.
- Audit logs are append-only and reviewable in `/admin/audit-logs`.

---

## Production checklist

- [ ] Set a strong `AUTH_SECRET`, real `DATABASE_URL`, and `APP_URL`.
- [ ] Replace the placeholder payment numbers in **Admin → PlatformConfig** (or edit `seed.ts` defaults before seeding) with real Telebirr / CBE Birr / bank accounts.
- [ ] Change the seeded admin password (`SEED_ADMIN_PASSWORD`) before first deploy.
- [ ] Prefer `STORAGE_DRIVER=s3` (private bucket) in production; keep `.storage/` outside `public/` if using the local driver.
- [ ] Run `npx prisma migrate deploy` and `npm run build`.
- [ ] Schedule the escrow auto-release job (or run it from `/admin`) and process seller payouts weekly.
