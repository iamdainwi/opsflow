# OpsFlow

A self-hosted IT request desk for access, equipment and software. Employees submit structured requests, assigned reviewers decide, IT records delivery and the requester confirms it worked.

**0.2.0 pilot candidate** · [Installation and recovery](docs/operations.md) · [User and pilot handbook](docs/pilot.md) · [Release notes](CHANGELOG.md) · [MIT license](LICENSE)

![The employee service catalog](website/catalog.png)

## Dedicated installation

Use a Linux server with Docker Compose, Bash, OpenSSL, tar, gzip and a DNS name pointed at that server. Allow Caddy to serve HTTPS on ports 80 and 443. From the repository root run the following with your own domain.

```bash
./opsflow install it.example.com
./opsflow status
```

Open the HTTPS site and enter the setup token from the generated private `.env.production`. Create your administrator, enroll an authenticator and save the recovery codes. Invite staff under Users. Promote a second reviewer and configure routing, business hours and SMTP as described in the [operator guide](docs/operations.md). Each customer operates an independent deployment.

```bash
./opsflow diagnostics
./opsflow backup
./opsflow upgrade
# Destructive recovery on an isolated target only
./opsflow restore backups/REPLACE_WITH_BACKUP_NAME --confirm-replace
```

## How requests work

| Role | Responsibilities |
| --- | --- |
| Employee | Submit, track, comment, correct, cancel, confirm delivery or report an issue |
| Manager | Review assigned requests, fulfill approved work, read IT queues, leave private notes and view reports |
| Administrator | Manage invitations, roles, policies, reassignments, account access and audit history |

Managed requests move from open or in review to approved, in fulfillment, fulfilled and closed. A reviewer can request corrections or reject. A requester can cancel before approval. A request for clarification pauses the deadline. The fulfillment owner records a completion note. A reported issue returns to fulfillment.

The API checks permissions and the current revision before applying a change. The original ticket workflow still applies to records created before setup. New submissions require the selected template ID and its structured answers. The catalog contains immutable policy revisions. All IT staff can see IT requests. This release has no separate HR or procurement privacy boundaries.

## Architecture

- Next.js App Router, TanStack Query, shadcn/ui and a same-origin HTTP-only session cookie.
- NestJS REST API, MySQL with Drizzle migrations, JWTs backed by revocable sessions and TOTP enrollment.
- Redis for stats, request throttling and BullMQ. A separate worker handles pending mail and deadline reminders.
- Local attachment volume or private S3-compatible storage. Supported uploads are PNG and JPEG images.
- Caddy is the only published production entry point. The API offers legacy routes and an equivalent `/api/v1` prefix. The browser uses Next.js routes under `/api`. Swagger is available on the development API at `/api/docs`.

## Local development

Use Node 24 and Docker Compose. Copy `.env.example` to `.env` if absent. Set unique local database passwords, matching DATABASE_URL, a JWT_SECRET of at least 32 characters and a SETUP_TOKEN of at least 24 characters. Use `openssl rand -hex 32` separately for each secret. Use the exact PUBLIC_URL in your browser.

```bash
docker compose up -d --wait database redis
cd server
npm ci
npm run db:migrate
npm run start:dev
```

In a second terminal run:

```bash
cd client
npm ci
API_URL=http://localhost:3000 PUBLIC_URL=http://localhost:3001 npm run dev -- -p 3001
```

To run the worker locally, build the server and run `node --env-file=../.env dist/worker.js` from the server directory. The local API uses port 3000. Use the production bundle for internet-facing installations. The development Compose file publishes database, Redis and API ports.

## Verification and release

```bash
(cd server && npm run lint && npm run typecheck && npm run test:cov && npm run build)
(cd client && npm run lint && npm run typecheck && npm test && npm run build)
```

Use an isolated, unconfigured database and Redis for integration testing. Run migrations, then `npm run test:e2e` in server. These tests create legacy users and requests. Run them before the installation flow. To regenerate API types, run the compiled development API and use `API_URL=http://127.0.0.1:3000 npm run generate:api` in client.

The Playwright test provisions its own organization and accounts. Only run on an unconfigured disposable installation. Export SETUP_TOKEN and PUBLIC_URL consistently for the running application and test. Run `npx playwright install chromium` and `npm run test:browser` in client. Set CAPTURE_DEMO=1 to refresh the catalog screenshot. The CI workflow demonstrates the complete sequence.

For the legacy API performance harness use a separate disposable database before setup. Set ALLOW_REGISTRATION=true and RATE_LIMIT_GENERAL=1000000 on the local benchmark API, then run `LOAD_API_URL=http://127.0.0.1:3000 npm run load` in server. Never enable these settings for customer instances. The harness uses 10,000 records and 20 connections by default.

The release workflow builds versioned AMD64 images with SBOM and provenance on version tags. The installer builds from source unless REGISTRY is explicitly set. No hosted service is needed for normal use. Preview the separate product site by opening `website/index.html`. Its interactive example has no connection to the application database.

Run `./scripts/package.sh` from a reviewed checkout to create the source release and checksum in `releases/`. Inspect untracked source files before distribution. Extract the archive into an empty directory and run the installer there.
