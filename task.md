# OpsFlow — Project Progress Tracker

Source of truth for scope: [opsflow_software_requirements_specification.md](opsflow_software_requirements_specification.md).
Legend: `[x]` done · `[~]` partially done / needs rework · `[ ]` not started.
Last audited against the codebase: 2026-12-07 (HEAD `6ce6f9f`).

---

## 0. Spec vs. Reality (decisions needed)

| Topic | SRS says | Code actually does | Status |
| :-- | :-- | :-- | :-- |
| ORM | Prisma (typo) | **Drizzle ORM** (`drizzle-orm@1.0.0-rc`, `drizzle-kit`) | Confirmed: Drizzle is correct. SRS references to Prisma (NFR-3.2 `PrismaModule`, NFR-4.2 `prisma/migrations/`, §5) now read Drizzle / `DrizzleModule` / `drizzle/` (SRS fixed) |
| Database | PostgreSQL 16 | **MySQL 9.7** (`mysql2`, `mysqlTable`, `compose.yaml`) | **Decided: stay on MySQL.** SRS updated accordingly |
| Test runner | Jest | **Vitest** (`vi.fn()`) | Update SRS wording (NFR-3.3) |
| Auth lib | Passport + bcrypt | Passport-JWT + `@nestjs/jwt` + `bcrypt` (replaced `@nestjs/authentication`) | **Done** |
| Ticket statuses | OPEN/IN_REVIEW/APPROVED/REJECTED | schema also has `CLOSED` | **Keep.** Transition rules for `CLOSED` still needed before building the state machine |
| Field naming | `fullName` | `name` | **Decided: `name` everywhere** |
| Audit table | `AuditLog` | not in schema | To build |

---

## 1. Repo & Tooling

- [x] Monorepo layout: `server/` (NestJS 12, ESM, TypeScript) and `client/` (Next.js 16, React 19, Tailwind 4, shadcn/base-ui)
- [x] Vitest unit + e2e configs, oxlint, prettier
- [x] `compose.yaml` with MySQL service (`opsflow_db`, volume `mysql-data`)
- [x] `.env` ignored by git
- [x] `.gitignore` no longer ignores `drizzle/`; migrations are committed
- [x] `.env.example` (add `REDIS_URL` with the Redis phase)
- [~] `README.md` — progress notes are fine but stale in places (mentions MySQL CLI, no setup/run instructions, no architecture)
- [x] GitHub Actions CI (`.github/workflows/ci.yml`): lint, typecheck, unit tests, build, migrate, e2e against MySQL + Redis service containers on PR and push to `main` (NFR-4.3). Not yet run on GitHub
- [x] Multi-stage `server/Dockerfile` (non-root, runs migrations then starts) and `compose.yaml` with API + MySQL + Redis; `docker compose up --build` verified (NFR-4.1). Set `API_PORT` if 3000 is taken
- [x] Initial Drizzle migration generated and applied (`server/drizzle/`)
- [x] NPM scripts `db:generate`, `db:migrate`, `db:studio`, `typecheck`

---

## 2. Backend — Current State (`server/`)

### 2.1 Infrastructure
- [x] `AppModule` wires `ConfigModule` (global), `DrizzleModule.forRoot`, `AuthenticationModule.forRoot()`, `UsersModule`, `AuthModule`
- [x] Drizzle schema: `users`, `tickets` (cuid2 ids, FKs `created_by` / `assignee_id`, enums, timestamps)
- [x] Drizzle relations defined (`schema/relations.ts`, creator/assignee)
- [x] `relations` passed to `drizzle()` in `DatabaseModule`
- [x] `DatabaseModule` wraps `DrizzleModule.forRootAsync` with `ConfigService`
- [x] Config loaded from `.env` / `../.env` and validated at startup (`config/env.validation.ts`)
- [x] Global `ValidationPipe` (whitelist, forbidNonWhitelisted, transform) + decorated DTOs (NFR-2.1)
- [x] Global exception filter, no internals leaked on 500s (NFR-3.1)
- [x] Swagger at `/api/docs` (FR-5.1)

- [x] Removed sample `AppController` / `AppService` and its e2e test (new e2e suite still to write)

### 2.2 Authentication & RBAC (FR-1.x)
- [x] **FR-1.1** `POST /auth/register` — validated, email normalized, 409 on duplicate, default role `employee`, sanitized response
- [x] `POST /auth/login` — returns `{ accessToken, user }`; constant-time-ish on unknown email
- [x] **FR-1.2** bcrypt, configurable rounds (default 12, min 10)
- [x] JWT signing/verification + global `JwtAuthGuard`; `@Public()` opt-out (FR-1.3). Role is re-read from DB on each request, so demotions apply immediately
- [x] `@Roles()` decorator + global `RolesGuard` (FR-1.3)
- [x] `@CurrentUser()` decorator
- [x] **FR-1.4** `PATCH /users/:id/role` (admin only, cannot change own role, audited in the same transaction)
- [x] Register DTO validation (name, email, password 8-72 chars)
- [x] Registration rejects a `role` field (400)
- [x] Responses never include the password hash

### 2.3 Users module
- [x] `UsersService`: `create`, `findAll`, `findOne`, `findOneByEmail` (parameterized via Drizzle — NFR-2.3)
- [x] Duplicate email handled via unique index, mapped to 409
- [x] Unknown id returns 404
- [x] `UsersController` locked down: `GET /users/me` (any user), `GET /users` and `GET /users/:id` (manager/admin), `PATCH /users/:id/role` (admin)
- [x] Scaffold `update()` / `remove()` stubs removed
- [x] Replaced by `UpdateRoleDto`
- [x] Single registration path: `POST /auth/register`

### 2.4 Tickets module (FR-2.x)
- [x] `TicketsModule`, controller, service, DTOs
- [x] **FR-2.1** `POST /tickets` (status `OPEN`, priority defaults to `MEDIUM`)
- [x] **FR-2.2** `GET /tickets` with `page`/`limit` (max 100) + filters (`status`, `priority`, `category`, `assigneeId`); employees only see their own
- [x] `GET /tickets/:id` — employees get 404 for tickets they don't own
- [x] **FR-2.3** `PATCH /tickets/:id/assign` (manager/admin; ticket `OPEN`/`IN_REVIEW`; assignee must be manager/admin)
- [x] **FR-2.4** State machine (`ticket-state-machine.ts`): `OPEN→IN_REVIEW/APPROVED/REJECTED`, `IN_REVIEW→APPROVED/REJECTED`, `APPROVED/REJECTED→CLOSED` (staff); `REJECTED→OPEN` only via `PATCH /tickets/:id/resubmit` by the creator with at least one changed field; `CLOSED` and `APPROVED→OPEN` impossible
- [x] Compare-and-set on status so concurrent writers get 409 instead of overwriting each other
- [x] Comments: `POST/GET /tickets/:id/comments` (owner + staff)
- [x] Status history via `GET /tickets/:id/audit`
- [x] Separation of duties: nobody (admins included) can approve or reject a ticket they created; another manager/admin must. Creators may still assign, move to `IN_REVIEW`, comment and close

### 2.5 Audit trail (FR-3.x)
- [x] `audit_logs` table (`ticketId` nullable for role changes, `actorId`, `action`, `previousState`, `newState` JSON, ms `createdAt`, monotonic `seq`)
- [x] `AuditModule` / `AuditService` (insert + read only)
- [x] **FR-3.1** Logged: ticket create, assign, status change, resubmit, role change
- [x] **FR-3.2** Ticket write + audit insert in one `db.transaction()`; e2e test proves a failed audit write rolls the ticket change back
- [x] **FR-3.3** `GET /tickets/:id/audit` chronological, permission-checked
- [x] Immutability enforced in code (no update/delete path). DB triggers were tried but need SUPER / `log_bin_trust_function_creators`, which isn't portable; revisit if the deployment allows it

### 2.6 Dashboard, cache, rate limiting (FR-4.x, NFR-2.2)
- [x] `RedisModule` (ioredis, global, graceful shutdown) + `REDIS_URL` config + Redis 7 service in compose (AOF persistence, healthcheck)
- [x] **FR-4.1** `GET /tickets/stats` (manager/admin): totals by status and priority, average resolution seconds (creation to latest approve/reject, from the audit log)
- [x] **FR-4.2** Cache-aside on `tickets:dashboard:stats`, TTL 120 s; Redis errors fall back to MySQL
- [x] **FR-4.3** Key deleted after the transaction commits on ticket create, status change and resubmit (not on a failed write). Assign doesn't affect stats, so it doesn't invalidate
- [x] **NFR-2.2** Redis sliding-window limiter (Lua script on a sorted set, Redis `TIME`): 60 req/min per IP general, 10 req/min on `/auth/login`; `Retry-After` on 429; fails open if Redis is down; `/health` exempt. Limits configurable via `RATE_LIMIT_GENERAL` / `RATE_LIMIT_LOGIN`; `TRUST_PROXY_HOPS` for deployments behind a load balancer
- [ ] Configurable SLA thresholds (Admin persona) — not covered by an FR number; clarify scope
- [ ] Admin system-wide analytics beyond stats — clarify scope

### 2.7 Health & observability
- [x] **FR-5.2** `GET /health` (public) probes MySQL and Redis with a 3 s timeout each
- [x] **FR-5.1** Swagger UI at `/api/docs` (JSON at `/api/docs-json`): bearer auth, request DTOs, response schemas, enums
- [x] Indexes (NFR-1.2): `tickets(status, created_at)`, `tickets(created_by)`, `tickets(assignee_id)`, `audit_logs(ticket_id)`, `ticket_comments(ticket_id)`
- [ ] Optional: `ObserveModule` per `server/AGENTS.md` (not required by the SRS)
- [ ] Measure p95 latency against NFR-1.1 (< 50 ms cached, < 200 ms indexed reads) with a load test

### 2.8 Testing (NFR-3.3)
- [x] Boilerplate specs replaced; 18 unit tests: `AuthService`, `UsersService`, `RolesGuard`, env validation, exception filter
- [x] Unit tests: `AuthService`, `UsersService`
- [ ] Unit tests: RBAC guards, state-machine transitions, cache invalidation
- [x] e2e suite (`npm run test:e2e`, 18 tests, files run serially) covering auth, RBAC, lifecycle, audit atomicity, stats cache + invalidation, health, Swagger, rate limiting against real Redis. It runs against the DB in `DATABASE_URL` with unique emails; point it at a dedicated test DB in CI
- [x] Coverage gate: `npm run test:cov` fails below 80% on `*.service.ts` (NFR-3.3); currently ~98-100% lines per service

---

## 3. Frontend (`client/`)

Stack: Next.js 16 (Cache Components, `proxy.ts`), React 19, Tailwind 4, default shadcn (base-nova) components with the default theme and system fonts, TanStack Query, react-hook-form + zod, axios.

### 3.1 Architecture
- [x] `api/`: axios instance (`client.ts`), error normalization (`errors.ts`), and one group per domain (`auth/`, `users/`, `tickets/`, each with `*.api.ts` + `*.types.ts`); shared enums in `common/`
- [x] `features/<domain>/`: hooks, schemas, query keys and components per domain (`auth`, `tickets`, `users`, `dashboard`)
- [x] `components/layout` (shell, sidebar, user menu, page header), `components/shared` (option select, pagination, query error), `components/ui` (shadcn, untouched except where the generator required)
- [x] Session via Next.js route handlers (BFF): `app/api/auth/login` sets an httpOnly cookie holding the JWT, `app/api/auth/logout` clears it, `app/api/[...path]` proxies an allowlist (`users`, `tickets`, `auth/register`) to the API with the bearer token attached. The browser never sees the JWT, and no CORS is needed on the API
- [x] `proxy.ts`: optimistic redirect of signed-out visitors to `/login?next=...` and signed-in users away from the auth pages. The API remains the authority; 401s clear the cookie and the axios interceptor returns the user to sign-in
- [x] Cookie `Secure` flag follows the request protocol (works over plain HTTP and behind TLS-terminating proxies)
- [x] Client IP forwarded via `X-Forwarded-For` so the API's per-IP rate limits apply per user, not per web container (verified)
- [x] Production image: `client/Dockerfile` (standalone output, non-root) and a `web` service in `compose.yaml` (`WEB_PORT`, default 3001). Compose sets the API's `TRUST_PROXY_HOPS` to 1

### 3.2 Screens
- [x] `/login`, `/register` (validation, server errors, `?next=` redirect with open-redirect guard)
- [x] `/tickets`: paginated table, status/priority/category filters and "assigned to me" kept in the URL; employees see only their own tickets
- [x] `/tickets/new`: create form
- [x] `/tickets/[id]`: details, status transitions (only valid ones for the viewer; no approve/reject on your own ticket), assign dialog, edit-and-resubmit dialog, comments, audit history timeline
- [x] `/dashboard` (manager/admin): totals, average time to decision, breakdown by status and priority, manual refresh
- [x] `/users` (manager/admin): list; admins can change roles (not their own)
- [x] Role-aware navigation; no-access state for staff-only pages

### 3.3 Verification
- [x] Lint, typecheck and production build pass
- [x] Headless-Chrome walkthrough against the Docker stack: sign-in/out, validation, ticket creation, review, assignment, reject, resubmit, approve, close, history, comments, dashboard, role change, no console errors
- [ ] Automated frontend tests (none yet; the walkthrough above was run ad hoc)
- [ ] Employees see "Assigned" instead of the reviewer's name (the API only lets staff list users); would need names in ticket responses
- [ ] Deployment note: rate-limit client IPs are only trustworthy behind a reverse proxy that sets `X-Forwarded-For`; directly exposed, a client could spoof it

## 4. Suggested Build Order

1. ✅ **Decisions** from section 0 (auth approach, `CLOSED` status, field naming)
2. ✅ **Foundations**: `.env` / `DATABASE_URL` fix, `ValidationPipe`, exception filter, class-validator DTOs, remove sample app code, fix `.gitignore`, first Drizzle migration
3. ✅ **Finish auth**: JWT issue/verify, global guard, `@Roles()` / `RolesGuard`, lock down `UsersController`, sanitize responses
4. ✅ **Tickets CRUD + state machine** with RBAC
5. ✅ **Audit log** table + transactional writes + timeline endpoint
6. ✅ **Redis**: module, stats endpoint (cache-aside + invalidation), rate limiting
7. ✅ **Swagger + health check + indexes**
8. ✅ **Real unit/e2e tests**, coverage gate
9. ✅ **Dockerfile + full compose + GitHub Actions CI**
10. ✅ **Frontend** screens
11. Update the README (SRS Prisma → Drizzle and Postgres → MySQL already fixed; Jest → Vitest still pending)

---

## 5. Changelog

| Date | Note |
| :-- | :-- |
| 2026-12-07 | Phase 4 done: frontend (BFF session, axios `api/` groups, TanStack Query, shadcn default theme), all screens, Dockerfile + compose `web` service. Verified end to end in headless Chrome against the Docker stack. |
| 2026-12-07 | Phase 3 done (backend complete): Redis in Docker, stats cache-aside + invalidation, sliding-window rate limiting, Swagger, health check, Dockerfile + full compose, GitHub Actions CI. 74 unit + 18 e2e tests pass; containerized stack smoke-tested. Coverage gate added (services 98-100%). Remaining backend: load test (NFR-1.1), README/SRS wording, optional SLA/analytics scope. Self-approval blocked.  |
| 2026-12-07 | Phase 2 done: tickets (CRUD, filters, assign, state machine, resubmit, comments), audit log with transactional writes, role-change auditing. 49 unit + 11 e2e tests pass. `CLOSED` rules defined. Next: Redis (stats cache, invalidation, rate limiting), Swagger, health, Docker, CI. |
| 2026-12-07 | Phase 1 done: foundations (config, validation, exception filter, migration), JWT auth, RBAC guards, users module cleanup, unit tests. Verified manually against MySQL. Next: tickets + state machine + audit log. |
| 2026-12-07 | Initial audit; `task.md` created. Completed so far: repo/tooling setup, Drizzle `users` + `tickets` schema, user signup API. In progress: login (no JWT yet). |
