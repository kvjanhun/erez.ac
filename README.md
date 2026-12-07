# erez.ac

Personal portfolio and dynamic CMS for **Konsta Janhunen**, built with **SvelteKit (Svelte 5)**, **GCP Firestore**, **Google Cloud Storage**, and **GCP Cloud Run (`europe-north1`)**.

## Local Development

```bash
cp .env.example .env
pnpm install
pnpm dev
```

- Public site (EN / FI): `http://localhost:5180` and `http://localhost:5180/fi`
- Admin Studio: `http://localhost:5180/admin` (uses `DEV_AUTH_BYPASS=true` locally when set in `.env`; strictly disabled in production)
- Dynamic SEO endpoints: `/sitemap.xml`, `/robots.txt`, `/healthz`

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
- `PUBLIC_SITE_URL` (leave empty on initial bootstrap to derive the live `https://*.run.app` URI automatically; later lock to the `*.run.app` URI or `https://erez.ac` when ready)
- `NOINDEX_SITE` (set to `true` while live on `*.run.app` before attaching `erez.ac` so search engines do not index the temporary Cloud Run URL; unset once `erez.ac` is attached)
- `GCP_RUNTIME_SERVICE_ACCOUNT` (recommended: least-privilege Cloud Run runtime service account with Firestore User, Storage Object Admin on `GCS_MEDIA_BUCKET`, and Secret Manager Secret Accessor)
- `GOOGLE_OAUTH_ENABLED` (set to `true` once `erez-google-oauth-client-id` and `erez-google-oauth-client-secret` exist in Secret Manager)
- `RESEND_SECRET_NAME` (set to `erez-resend-api-key` once that secret exists in Secret Manager)
- `CONTACT_FROM_EMAIL` (optional sender address for Resend; defaults to `noreply@erez.ac`)
- `CONTACT_TO_EMAIL` (optional fallback recipient if profile email is unset; defaults to `hello@erez.ac`)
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
- `erez-resend-api-key` (optional; mounted when `RESEND_SECRET_NAME` is configured)
- `erez-indexnow-key` (optional; mounted when `INDEXNOW_SECRET_NAME` is configured)
