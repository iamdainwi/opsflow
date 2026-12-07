# OpsFlow

Enterprise service request and approval workflow system. Employees raise requests (IT access, infrastructure, procurement); managers and admins review, assign, approve or reject them; every change is recorded in an audit trail.

- **API**: NestJS 12 (ESM, TypeScript), MySQL via Drizzle ORM, Redis, JWT auth
- **Web**: Next.js 16 (App Router, Cache Components), TanStack Query, shadcn/ui, axios
- **Runtime**: Docker Compose (MySQL 9, Redis 7, API, web)

## Contents

1. [Features](#features)
2. [Quick start](#quick-start)
3. [Local development](#local-development)
4. [Configuration](#configuration)
5. [Architecture](#architecture)
6. [Ticket workflow](#ticket-workflow)
7. [API overview](#api-overview)
8. [Authentication and sessions](#authentication-and-sessions)
9. [Caching and rate limiting](#caching-and-rate-limiting)
10. [Testing](#testing)
11. [Load test results](#load-test-results)
12. [CI](#ci)
13. [Design decisions and limitations](#design-decisions-and-limitations)

## Features

| Role | Can do |
| --- | --- |
| Employee | Register, raise tickets, view own tickets, comment, edit and resubmit a rejected ticket, read own ticket history |
| Manager | Everything an employee can, plus see all tickets, start review, assign, approve/reject (not their own), close, view the dashboard and the user list |
| Admin | Everything a manager can, plus change user roles |

Also: filterable and paginated ticket list, per-ticket comments and full audit history, a dashboard with status/priority breakdowns and average resolution time, health endpoint, OpenAPI docs.

## Quick start

Requires Docker with Compose.

```bash
cp .env.example .env
# set MYSQL_ROOT_PASSWORD, MYSQL_PASSWORD and a JWT_SECRET of 32+ characters
docker compose up -d --build
```

| Service | URL |
| --- | --- |
| Web | http://localhost:3001 |
| API | http://localhost:3000 |
| API docs (Swagger) | http://localhost:3000/api/docs |
| Health | http://localhost:3000/health |

The API container applies database migrations on startup. New accounts are created as `employee`. To create the first admin, register through the UI and promote the account in the database:

```bash
docker compose exec database mysql -uroot -p opsflow \
  -e "UPDATE users SET roles='admin' WHERE email='you@example.com'"
```

Admins can then promote others from the **Users** page.

Stop with `docker compose down` (add `-v` to also delete the database volume).

## Local development

Requires Node 24. Start MySQL and Redis only:

```bash
docker compose up -d database redis
```

API:

```bash
cd server
npm ci
npm run db:migrate
npm run start:dev          # http://localhost:3000
```

Web (create `client/.env.local` with `API_URL=http://localhost:3000`):

```bash
cd client
npm ci
npm run dev                # http://localhost:3000 by default; use -p 3001 if the API is on 3000
```

Useful scripts

| Where | Command | Purpose |
| --- | --- | --- |
| server | `npm run db:generate` | Generate a migration after editing `src/database/schema` |
| server | `npm run db:migrate` | Apply migrations |
| server | `npm run lint`, `typecheck`, `format` | Static checks (oxlint, tsc, prettier) |
| client | `npm run lint`, `typecheck`, `format` | Static checks (eslint, tsc, prettier) |

## Configuration

Root `.env` (read by Docker Compose and by the API when run on the host):

| Variable | Default | Description |
| --- | --- | --- |
| `MYSQL_ROOT_PASSWORD`, `MYSQL_USER`, `MYSQL_PASSWORD`, `MYSQL_DATABASE` | none | MySQL container credentials. Keep user/password URL-safe (letters, digits, `- _ .`), Compose embeds them in a URL |
| `DATABASE_URL` | none | Connection string used when the API runs on the host |
| `REDIS_URL` | none | Redis connection string |
| `JWT_SECRET` | none | Signing key, at least 32 characters (startup fails otherwise) |
| `JWT_EXPIRES_IN_SECONDS` | `3600` | Access token lifetime; also the session cookie lifetime |
| `BCRYPT_SALT_ROUNDS` | `12` | bcrypt cost, minimum 10 |
| `RATE_LIMIT_GENERAL` | `60` | Requests per minute per client IP |
| `RATE_LIMIT_LOGIN` | `10` | Login attempts per minute per client IP |
| `TRUST_PROXY_HOPS` | `0` (Compose: `1`) | Number of reverse proxies in front of the API, used to resolve the real client IP |
| `PORT` | `3000` | API port |
| `API_PORT`, `WEB_PORT` | `3000`, `3001` | Host ports published by Compose |

The API validates its environment at startup and refuses to boot on invalid values.

Web (`client/.env.local`, or container environment): `API_URL`, the base URL of the API as seen by the Next.js server (Compose sets `http://api:3000`). The browser never talks to the API directly.

## Architecture

```
Browser ──► Next.js (web) ──► NestJS API ──► MySQL
              │  BFF proxy        │
              │  httpOnly cookie  └────────► Redis (cache, rate limit)
```

Repository layout

```
server/
  src/
    auth/       register, login, JWT strategy, guards, @Public/@Roles/@CurrentUser
    users/      profile, listing, role management
    tickets/    CRUD, workflow state machine, comments, stats
    audit/      append-only audit log writer and reader
    redis/      Redis client, cache service, rate-limit storage
    health/     /health (MySQL + Redis)
    database/   Drizzle schema, migration runner
    common/     exception filter and shared helpers
    config/     environment validation
  drizzle/      SQL migrations
  test/         end-to-end tests
  scripts/      load test
client/
  app/          routes: (auth) login/register, (app) tickets, dashboard, users; app/api BFF route handlers
  api/          axios client and per-domain modules (auth, users, tickets) with typed DTOs
  features/     feature modules (components, schemas, hooks) per domain
  components/   layout, shared and shadcn/ui components
  lib/server/   server-only helpers (session cookie, upstream fetch)
  proxy.ts      route protection and redirects
compose.yaml    database, redis, api, web
```

Data model (MySQL, Drizzle)

- `users`: id, name, unique email, bcrypt hash, role (`employee | manager | admin`)
- `tickets`: id, title, description, category, priority, status, creator, assignee; indexed on `(status, created_at)`, creator and assignee
- `ticket_comments`: ticket, author, body
- `audit_logs`: ticket (nullable), actor, action, previous and new state (JSON), millisecond timestamp, auto-increment sequence for stable ordering

Ticket creation, status changes, assignment, resubmission and role changes each write their audit row in the same transaction as the change.

## Ticket workflow

```
OPEN ──► IN_REVIEW ──► APPROVED ──► CLOSED
  │          │
  └──────────┴────────► REJECTED ──► CLOSED
                          │
                          └─(creator resubmits)──► OPEN
```

Rules enforced by the API:

- Only managers and admins change status or assign. Allowed moves: `OPEN → IN_REVIEW | APPROVED | REJECTED`, `IN_REVIEW → APPROVED | REJECTED`, `APPROVED | REJECTED → CLOSED`. `CLOSED` is terminal. Anything else returns `400`.
- Separation of duties: nobody, admins included, can approve or reject their own ticket (`403`). They may still start review or close it.
- Only the creator can resubmit, only from `REJECTED`, and only with at least one changed field; the ticket returns to `OPEN`.
- Assignment is allowed while `OPEN` or `IN_REVIEW`, and the assignee must be a manager or admin.
- Status updates use compare-and-set on the current status, so two reviewers acting at once cannot both succeed (`409`).
- Employees see only their own tickets and audit history; staff see everything.

## API overview

All routes except those marked public require `Authorization: Bearer <token>`. Full schemas are in Swagger at `/api/docs`. Errors share one shape: `{ statusCode, timestamp, path, message }`.

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| POST | `/auth/register` | public | Create an employee account |
| POST | `/auth/login` | public, stricter rate limit | Returns `{ accessToken }` |
| GET | `/users/me` | any | Current user |
| GET | `/users` | staff | List users |
| GET | `/users/:id` | staff | One user |
| PATCH | `/users/:id/role` | admin | Change role |
| POST | `/tickets` | any | Create a ticket |
| GET | `/tickets` | any | List with `page`, `limit` (max 100), `status`, `priority`, `category`, `assigneeId` |
| GET | `/tickets/stats` | staff | Totals, by status, by priority, average resolution time (cached) |
| GET | `/tickets/:id` | owner or staff | One ticket |
| PATCH | `/tickets/:id/status` | staff | Move through the workflow |
| PATCH | `/tickets/:id/assign` | staff | Assign to a manager or admin |
| PATCH | `/tickets/:id/resubmit` | creator | Edit and reopen a rejected ticket |
| GET | `/tickets/:id/audit` | owner or staff | Audit history |
| GET, POST | `/tickets/:id/comments` | owner or staff | Comments |
| GET | `/health` | public | MySQL and Redis status |

## Authentication and sessions

The API issues a signed JWT (HS256) on login. Passwords are hashed with bcrypt. Authorization is enforced by global guards in this order: rate limiter, JWT, role check. Routes are private by default; `@Public()` opts out.

The web app uses a backend-for-frontend pattern so the token never reaches browser JavaScript:

1. The browser posts credentials to the Next.js route `/api/auth/login`.
2. That handler calls the API and stores the token in an `httpOnly`, `SameSite=Lax` cookie (`opsflow_session`). `Secure` is set when the request is HTTPS, including behind a proxy that sets `X-Forwarded-Proto`.
3. Browser code calls same-origin `/api/*` through axios. A catch-all route handler adds the bearer token and forwards the request to the API. Only `users`, `tickets` and `auth/register` are forwarded.
4. A `401` from the API clears the cookie and the axios interceptor redirects to `/login?next=...`.
5. `proxy.ts` redirects unauthenticated visitors away from app pages and signed-in users away from login/register. Staff-only pages (dashboard, users) are also gated in the UI; the API is the real authority.

## Caching and rate limiting

- **Cache-aside in Redis** for `/tickets/stats`, with a 120 second TTL, invalidated whenever a ticket is created or changes. If Redis is down the cache service fails soft and the request falls through to MySQL.
- **Rate limiting** is a sliding window in Redis (Lua script, atomic across API instances): 60 requests per minute per client IP in general, 10 per minute on login. Exceeding it returns `429`. If Redis is unavailable the limiter fails open.
- **Client IP**: the web container forwards `X-Forwarded-For` to the API, so the API runs with `TRUST_PROXY_HOPS=1` in Compose. Never publish the web port to the internet without a trusted proxy in front of it overwriting `X-Forwarded-For`, otherwise clients could spoof their IP and dodge limits.

## Testing

```bash
# API: unit tests with coverage gate (80% threshold, currently ~99% lines)
cd server && npm run test:cov

# API: end-to-end tests against real MySQL and Redis (run migrations first)
cd server && npm run db:migrate && npm run test:e2e

# Web: component, route-handler and unit tests (Vitest, jsdom, Testing Library)
cd client && npm test
cd client && npm run test:cov
```

| Suite | Tests | Notes |
| --- | --- | --- |
| API unit | 78 | Services, state machine, guards, rate-limit storage; mocked database and cache |
| API e2e | 19 | Real database and Redis: auth, role enforcement, full workflow, separation of duties, concurrency conflict, audit trail, rate limiting. Files run serially because they share Redis and the client IP |
| Web | 123 | Forms and validation, ticket list/filters, actions, comments, audit timeline, users table, dashboard, session and proxy route handlers, API client interceptors |

The e2e tests create their own users and tickets (identifiable by test email domains) and should be run against a development database, not production.

## Load test results

Reproduce with the API running with the rate limits raised, since the defaults would throttle the test itself:

```bash
RATE_LIMIT_GENERAL=10000000 RATE_LIMIT_LOGIN=1000000 API_PORT=3100 docker compose up -d --no-deps api
cd server && npm run load        # LOAD_TICKETS, LOAD_DURATION, LOAD_CONNECTIONS to tune
docker compose up -d --no-deps api   # restore defaults
```

The script (`server/scripts/load-test.mjs`, autocannon) registers throwaway users in the `load.test` domain, seeds 10,000 tickets, runs each scenario for 10 seconds with 20 concurrent connections, prints a table and deletes everything it created.

Results on a developer laptop (Docker Desktop, API in a container, 10,001 tickets):

| Scenario | Requests/s | p50 | p97.5 | p99 | Errors |
| --- | --- | --- | --- | --- | --- |
| `GET /tickets/stats` (Redis cached) | 8,138 | 2 ms | 5 ms | 6 ms | 0 |
| `GET /tickets?status=OPEN&limit=20` | 3,835 | 4 ms | 8 ms | 9 ms | 0 |
| `GET /tickets?page=250&limit=20` (deep page) | 661 | 29 ms | 43 ms | 49 ms | 0 |
| `GET /tickets/:id` | 6,795 | 2 ms | 6 ms | 7 ms | 0 |
| `POST /tickets` (write plus audit row) | 1,569 | 12 ms | 19 ms | 22 ms | 0 |

Targets were p95 under 50 ms for the cached stats endpoint and under 200 ms for indexed reads and writes; all scenarios are well inside them. Login is deliberately excluded from throughput numbers because bcrypt cost (12 rounds) dominates and the endpoint is rate limited by design.

## CI

`.github/workflows/ci.yml` runs on pushes to `main` and on pull requests:

- **server**: install, lint, typecheck, unit tests with coverage gate, build, migrate, e2e (MySQL and Redis service containers)
- **client**: install, lint, typecheck, tests, production build

## Design decisions and limitations

- **MySQL with Drizzle ORM**: schema in TypeScript, SQL migrations committed under `server/drizzle`, applied automatically by the API container on start.
- **Audit log immutability is enforced in code**, not by database triggers: the audit service exposes only insert and read, and nothing updates or deletes rows. Triggers would require privileges that managed MySQL services typically do not grant. Restrict the application's database user accordingly in production.
- **Fail-soft Redis**: a Redis outage degrades performance and removes rate limiting; it does not take the API down.
- **Pagination** is offset-based. Deep pages cost more (see the load results); switch to keyset pagination if tickets grow into the millions.
- **Sessions are stateless JWTs** with a fixed lifetime and no server-side revocation list. Logging out clears the cookie; a leaked token stays valid until it expires. Keep `JWT_EXPIRES_IN_SECONDS` short if that matters.
- **Employees see "Assigned" rather than the reviewer's name**, because the user directory is staff-only. Exposing assignee names to ticket owners would need an API change.
- **Not included**: SLA thresholds and overdue flagging, system-wide analytics beyond the dashboard, email notifications, file attachments, and SSO.
- **HTTPS** is expected to be terminated by a reverse proxy in front of the web container.

## License

See [LICENSE](LICENSE).
