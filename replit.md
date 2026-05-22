# RetailPulse

A full-stack POS & Inventory Management SaaS for Nigerian retailers — sales, inventory, purchases, expenses, staff, P&L reporting, and subscription billing via Paystack.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string
- Required env: `SESSION_SECRET` — JWT signing secret (set)
- Optional env: `PAYSTACK_SECRET_KEY`, `PAYSTACK_PUBLIC_KEY` — Paystack API keys for subscription billing
- Optional env: `PAYSTACK_BASIC_PLAN_CODE`, `PAYSTACK_PRO_PLAN_CODE`, `PAYSTACK_ENTERPRISE_PLAN_CODE` — Paystack plan codes for recurring billing

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Auth: JWT via httpOnly cookies (SESSION_SECRET), bcryptjs for password hashing
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)
- Frontend: React + Vite + TailwindCSS + shadcn/ui

## Where things live

- `lib/db/src/schema/` — all 11 DB tables (categories, products, suppliers, staff, sales, purchases, expenses, returns, stores, users, subscriptions)
- `lib/api-spec/openapi.yaml` — OpenAPI spec (source of truth for generated hooks)
- `lib/api-client-react/src/generated/` — generated React Query hooks
- `artifacts/api-server/src/routes/` — all Express route handlers
- `artifacts/api-server/src/middleware/auth.ts` — JWT auth + subscription middleware
- `artifacts/pos-app/src/pages/` — all frontend pages
- `artifacts/pos-app/src/context/auth.tsx` — AuthContext with useAuth hook
- `artifacts/pos-app/src/lib/currency.ts` — formatCurrency() utility (₦)

## Architecture decisions

- **Auth**: JWT stored in httpOnly cookie (`token`), signed with SESSION_SECRET. Payload: `{ userId, storeId, role, email, name }`.
- **Multi-tenancy**: Each store is isolated by `storeId`. All business data is scoped to a store. Users belong to a store with a role (admin/manager/staff).
- **Subscription**: 7-day free trial on signup. After trial, store must subscribe via Paystack to access protected routes (402 if not subscribed).
- **Super admin**: Users with `storeId === 1` (first registered) or `role === "superadmin"` can access `/api/admin/*` routes.
- **Currency**: All prices stored as Drizzle `numeric` (string in JS). Displayed in Naira (₦) using `formatCurrency()`.
- **Subscription plans**: Basic ₦7,500/mo, Pro ₦12,000/mo, Enterprise ₦28,000/mo. Paystack processes payments; webhook handles recurring events.

## Product

- Signup → creates a store + admin user → 7-day free trial starts
- Login → JWT cookie → redirected to dashboard
- Dashboard: today's revenue, top products, sales chart, expense breakdown
- Inventory: products with stock tracking, cost/price, low-stock alerts
- Sales: full POS new sale flow, sales history with receipt modal
- Purchases: purchase orders from suppliers
- Expenses: categorized expense tracking
- Staff: employee management with sales tracking
- Returns: sales returns and refunds
- Reports: P&L, revenue vs expense charts, category breakdown
- Subscribe: Paystack-powered subscription plans page (after trial)
- Admin: super-admin dashboard showing all stores, subscribers, revenue stats

## User preferences

- Currency: Nigerian Naira (₦) throughout the app
- Use `formatCurrency(value)` from `lib/currency.ts` for display
- All routes behind auth + subscription middleware
- Never expose password hashes in API responses

## Gotchas

- Drizzle `numeric` columns return strings — always wrap in `Number()` when returning JSON, and `String()` when inserting
- Run `pnpm --filter @workspace/api-spec run codegen` after any OpenAPI spec changes
- Run `pnpm --filter @workspace/db run push` after DB schema changes
- Auth routes (`/api/auth/*`), subscription routes (`/api/subscriptions/*`), and admin routes (`/api/admin/*`) are NOT behind `requireSubscription`
- The webhook endpoint at `/api/subscriptions/webhook` must be registered in your Paystack dashboard

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
