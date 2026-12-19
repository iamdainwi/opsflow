# Running a dedicated OpsFlow instance

## Install

Use one Linux host per installation. The release workflow builds for AMD64. The local build uses the Docker host architecture. Install Bash, OpenSSL, Docker Engine with Compose v2 or newer, gzip and tar. Point a DNS record at the host and permit inbound traffic on 80 and 443. Caddy manages HTTPS. Use a trusted internal certificate configuration for internal DNS. Do not expose the development Compose stack to customers.

From a checkout of the intended release, run `./opsflow install it.example.com` with your own domain. The command writes a private `.env.production`, builds local images, initializes storage and grants the API restricted database privileges. Use `./opsflow status` to review container states. The migration job should exit successfully. If setup is interrupted, keep the same configuration and rerun install.

1. Read SETUP_TOKEN locally from the protected configuration file. Open the HTTPS site, enter that token, your company, time zone and administrator credentials. An existing administrator upgrading from the old schema can use their original email and password.
2. Add the generated setup key to a TOTP app, enter a code and save the single-use recovery codes in an independent password vault. Sign in with a fresh code. Administrators must enroll. Other staff can opt in through Security.
3. Configure a mail relay in the environment file, then rerun install to apply configuration changes. Set SMTP_HOST, SMTP_PORT, SMTP_FROM, SMTP_USER and SMTP_PASSWORD. Use port 465 for implicit TLS or 587 with STARTTLS. Quote special values in the Compose environment file. Send a test under Workspace settings and verify receipt. SMTP and the worker are required for password recovery. Without SMTP, share administrator-generated invitations privately.
4. Under Users, invite staff by pasting work addresses or importing a single-column CSV. The limit is 50 addresses per batch. Invitations expire after 48 hours. A replacement link invalidates the previous one. Recovery links expire after 30 minutes. Keep link fragments intact.
5. Promote another staff member and configure a separate escalation contact before testing requests from the default reviewer. If the requester and reviewer match, the escalation contact handles review. Reviewers cannot decide their own requests. Publish settings for each template. Existing requests retain their policy revision. Active work may need manual reassignment after a role change or suspension.
6. Configure workdays and opening and closing hours. The default is Monday through Friday, 09:00–17:00. Deadlines use a single same-day window in the selected time zone. Hours are per template, with the priority selected alongside the targets. The calendar excludes nonworking weekdays. Public holidays are not modeled.
7. Run one request with separate requester and reviewer accounts. Verify notification receipt and the final audit timeline. Schedule and rehearse backups before admitting customer data.

### Configuration and access

The Compose project is `opsflow-prod`. Use `docker compose --env-file .env.production -f compose.production.yaml` for low-level administration. Keep the environment file and backup directory readable only by the operator. The JWT secret also protects TOTP and pending mail material. Preserve it for restores. Changing it without a data migration breaks access to that material.

The production bundle keeps the API, database, Redis and worker on the Docker network. The migration job runs with database administration privileges. The runtime account has only select and insert privileges on the audit and template history tables. Keep Docker access restricted. Customer admins control all staff permissions and can read all IT activity. This deployment is for a single trust domain.

Session lifetime defaults to one hour. Role changes, suspension, password reset and authenticator enrollment revoke existing sessions. Administrators cannot demote or suspend their own account. Keep a second enrolled administrator for continuity. A password reset retains MFA. Monitor the system clock if authenticator codes fail.

### Files and external services

Uploads accept PNG and JPEG images up to 2 MiB and 16 megapixels. The API validates and re-encodes each image in memory before storage. Other formats are rejected. This is not an antivirus quarantine. Local files live in the uploads volume. For a private S3-compatible bucket set S3_BUCKET, AWS_REGION, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY and optionally S3_ENDPOINT. Grant only the required bucket access and test upload, retrieval and deletion before enabling it. Changing storage does not migrate previous files. Keep bucket versioning and backups separate.

The worker checks deadlines and mail every 15 seconds. It sends a reminder during the last hour and escalates overdue work to the policy contact. It attempts mail delivery up to five times. Workspace settings lists failed deliveries for manual retry. A successful enqueue does not confirm delivery. SMTP is at-least-once across crash recovery. Use message IDs to investigate duplicates.

## Backup and recovery

`./opsflow backup` briefly stops application writes, dumps MySQL, archives local attachments and saves configuration and checksums under `backups/`. Allow for downtime. Schedule this using the host scheduler. Encrypt backups off-host, restrict access, rotate old copies and document restoration times. The local backup includes secrets in plaintext. Back up an external bucket at the same recovery point. Redis only stores disposable caches, rate limits and mail jobs rebuilt from the database.

Restore first on an isolated host with outbound mail blocked. Check out the exact version that created the archive. Place its protected config at `.env.production` on a fresh host, change DNS settings as needed, run install to prepare images and volumes, then run:

```sh
./opsflow restore backups/REPLACE_WITH_BACKUP_NAME --confirm-replace
./opsflow diagnostics
```

The restore overwrites the database and local uploads and clears the dedicated Redis database. It requires the original JWT secret and a trusted, intact archive. Keep the old host stopped until the restored host has been checked. Verify account access, original request numbers, audit entries, attachments and pending notifications before enabling mail. Backups can restore older sessions, invitations and password reset links. Revoke outstanding sessions and links under your incident procedure when recovering from an incident.

## Upgrade and rollback

Save the current release tag and environment file. Review the changelog and back up before changing releases. Obtain the next release, update VERSION in the environment file to match, then run `./opsflow upgrade`. The command prepares images, checkpoints the existing data, runs migrations once, and starts the API, worker, web app and edge. Run diagnostics and a full request. Existing legacy tickets keep their previous status rules and receive a request number. Users sign in again. Existing development volumes are independent from production volumes. Import a verified MySQL dump into a separate test deployment before moving from development Compose.

For a failed migration, keep traffic disabled, restore the previous code and configuration, prepare the previous images and restore the pre-upgrade backup. Do not run an old application against a newer schema without compatibility verification. Keep any external bucket synchronized. Never remove a customer's Docker volumes during an upgrade.

## Monitoring and troubleshooting

- Run `./opsflow status` and `./opsflow diagnostics`. Monitor container restarts, disk space, HTTP error rate, backup age and pending mail. The API emits JSON request IDs, status and latency. Configure Docker log rotation on the host.
- The private API exposes `/health/live` for liveness and `/health` for database and Redis readiness. Redis outages interrupt the worker and application rate limiting. Set edge limits separately.
- A blank catalog means setup did not finish. A blocked self-review means another active reviewer or escalation contact is needed. A conflict means another writer changed the request. Reload before deciding.
- Check PUBLIC_URL, TLS and proxy headers if sign-in fails. Do not place the web container directly on an untrusted network.
- Keep passwords, tokens, customer data and environment files out of public support requests.
