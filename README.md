# erez.ac

Personal portfolio and dynamic CMS for **Konsta Janhunen**, built with **SvelteKit (Svelte 5)**, **GCP Firestore**, **Google Cloud Storage**, and **GCP Cloud Run (`europe-north1`)**.

## Local Development

```bash
cp .env.example .env
pnpm install
pnpm dev
```

- Public site (EN / FI): `http://localhost:5180` and `http://localhost:5180/fi` (including `/privacy` and `/licenses` notice pages)
- Admin Studio & Messages Inbox: `http://localhost:5180/admin` and `http://localhost:5180/admin/messages` (uses `DEV_AUTH_BYPASS=true` locally when set in `.env`; strictly disabled in production). Public visibility for Projects & Images, Tech Stack, and Message can be toggled in `/admin` (and `/contact` directly in `/admin/messages`); disabled paths return `404` and are removed from navigation and `/sitemap.xml`. Project cards support searchable Simple Icons tech stacks (3,400+ tools, selectable at creation and reorderable), up/down ordering across projects, gallery, stack layers, and nested items, opt-out client-side WebP optimization (max 2400px) on image uploads, and an inbox with auto-read on expand plus bulk mark read/unread.
- Dynamic SEO & verification endpoints: `/sitemap.xml`, `/robots.txt`, `/health`, `/api/altcha`

### Optional: Local Firestore Emulator

```bash
docker compose up -d firestore-emulator
STORAGE_DRIVER=firestore FIRESTORE_EMULATOR_HOST=localhost:8080 GCP_PROJECT_ID=demo-erez pnpm dev
```

## Verification Suite

```bash
pnpm verify
```

Runs Biome lint/format check, `svelte-check` type verification, Vitest unit/contract tests, production build, and Playwright browser + SEO + admin guard tests.

## Production Deployment (GCP Cloud Run)

Pushing to `main` triggers `.github/workflows/deploy.yml`, which re-runs all verification gates before building the multi-stage container and deploying to Cloud Run via keyless Workload Identity Federation.

### Required GitHub Repository Variables (`Settings → Secrets and variables → Actions → Variables`)
- `GCP_PROJECT_ID`
- `ADMIN_EMAIL`
- `GCS_MEDIA_BUCKET` (configure Uniform Bucket-Level Access with `allUsers: roles/storage.objectViewer` for public images)

### Optional GitHub Repository Variables
- `PUBLIC_SITE_URL` (leave empty on initial bootstrap to derive the live `https://*.run.app` URI automatically; later lock to `https://erez.ac` when attaching the custom domain. **Important:** `.github/workflows/deploy.yml` also binds SvelteKit's `ORIGIN` to `PUBLIC_SITE_URL`, so when migrating from `*.run.app` to `https://erez.ac`, update `PUBLIC_SITE_URL=https://erez.ac`, add `https://erez.ac/admin/auth/callback` to Google OAuth Authorized Redirect URIs, and redeploy—otherwise `POST` forms on `erez.ac` will return `403 Cross-site POST form submissions are forbidden`.)
- `NOINDEX_SITE` (set to `true` while live on `*.run.app` before attaching `erez.ac` so search engines do not index the temporary Cloud Run URL; unset or set to `false` once `erez.ac` is attached)
- `GCP_RUNTIME_SERVICE_ACCOUNT` (recommended: least-privilege Cloud Run runtime service account with Firestore User, Storage Object Admin on `GCS_MEDIA_BUCKET`, and Secret Manager Secret Accessor)
- `GOOGLE_OAUTH_ENABLED` (set to `true` once `erez-google-oauth-client-id` and `erez-google-oauth-client-secret` exist in Secret Manager)
- `TELEGRAM_ENABLED` (set to `true` once `erez-telegram-bot-token` and `erez-telegram-chat-id` exist in Secret Manager for instant PII-free contact message alerts)
- `INDEXNOW_SECRET_NAME` (set to `erez-indexnow-key` once that secret exists in Secret Manager)
- `GCS_MEDIA_PUBLIC_BASE_URL` (optional custom CDN origin for uploaded media)
- `XFF_DEPTH` (defaults to `1` for Cloud Run directly; set to `2` if fronted by an extra reverse proxy like Cloudflare)

### Required GitHub Secrets
- `GCP_WORKLOAD_IDENTITY_PROVIDER`
- `GCP_DEPLOY_SERVICE_ACCOUNT`

### GCP Secret Manager Secrets (mounted by Cloud Run)
- `erez-session-secret` (**required** — 32+ random bytes, e.g. `openssl rand -hex 32`)
- `erez-google-oauth-client-id` (optional; mounted when `GOOGLE_OAUTH_ENABLED=true`)
- `erez-google-oauth-client-secret` (optional; mounted when `GOOGLE_OAUTH_ENABLED=true`)
- `erez-telegram-bot-token` (optional; mounted when `TELEGRAM_ENABLED=true`)
- `erez-telegram-chat-id` (optional; mounted when `TELEGRAM_ENABLED=true`)
- `erez-indexnow-key` (optional; mounted when `INDEXNOW_SECRET_NAME` is configured)

### Firestore Message Retention (1-Year Native TTL)
Contact messages older than 1 year (365 days) are automatically deleted by the application on inbox reads and read-state updates (and legacy Firestore messages missing `expireAt` are lazily backfilled on read). To ensure expired messages are also deleted automatically by GCP during zero-traffic periods, enable the one-time Firestore TTL policy on `messages.expireAt`:

```bash
gcloud firestore fields ttls update expireAt \
  --collection-group=messages \
  --enable-ttl \
  --project="<GCP_PROJECT_ID>"
```
