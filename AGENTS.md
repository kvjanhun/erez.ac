# AGENTS.md — erez.ac Engineering Constitution

This repository is **agent-first, human-curated**, with no staging environment: local development is the preview environment, and green `main` deploys directly to GCP Cloud Run (`europe-north1`).

## Architecture Locks
- **Framework:** SvelteKit (Svelte 5 Runes) with `@sveltejs/adapter-node`.
- **Database:** GCP Firestore (`eur3`) via granular documents (`site/profile`, including `sections` visibility toggles for `projects`/`stack`/`contact`, `projects/{slug}`, `gallery/{id}`, `stack/{id}`, and admin-only `messages/{id}`), validated by Zod in `src/lib/schemas/content.ts` (with `sveltekit-superforms` form schemas in `src/lib/schemas/forms.ts`). Local dev & CI default to `STORAGE_DRIVER=local` (`data/local-dev.json`).
- **Contact & Anti-Abuse:** Public `/contact` can be toggled off from `/admin` or `/admin/messages` (returning `404` on `/contact`, `/fi/contact`, form `POST`, and `/api/altcha`). When enabled, it persists sanitized entries (500-char cap, optional name, unverified contact sniffed as `email`/`@handle`/`other`) to Firestore `messages/{id}` for reading in `/admin/messages`, sends a bounded-timeout plain-text Telegram Bot ping (`TELEGRAM_BOT_TOKEN` + `TELEGRAM_CHAT_ID`, no `parse_mode` or link previews), and enforces headless self-hosted ALTCHA (`altcha-lib` via `/api/altcha` + 5-min replay guard), honeypot, `Sec-Fetch-Site` + SvelteKit CSRF origin checks, and an in-memory 2-messages-per-3-minute per-IP rate limit.
- **Media:** Google Cloud Storage (`MEDIA_DRIVER=gcs` in prod, `static/uploads/` locally), magic-byte verified via `file-type`.
- **Auth:** Single-email Google OAuth 2.0 (PKCE via `oauth4webapi`) allowlisting `ADMIN_EMAIL` + HMAC-SHA256 signed `HttpOnly` session cookies. `DEV_AUTH_BYPASS` is strictly disabled when `NODE_ENV=production`.
- **SEO & i18n:** Real SSR routes with `[[lang=lang]]` (`/` EN, `/fi` FI), unique per-route titles & meta descriptions, full Open Graph/Twitter card tags (`static/og-image.png`), favicon fallbacks (`favicon.ico`, `favicon-96x96.png`, `apple-touch-icon.png`), canonical + `hreflang` links, page-scoped JSON-LD (`ProfilePage`/`CollectionPage`/`ContactPage`, escaping `<` as `\u003c`), custom bilingual `noindex` error page (`src/routes/+error.svelte`), dynamic `/sitemap.xml` driven by Firestore `updatedAt` timestamps, production canonical-host enforcement (`www.` → apex `301`/`308` redirect except `/health`, and `X-Robots-Tag: noindex, nofollow` + `Disallow: /` on non-canonical hosts such as `*.run.app`), optional `NOINDEX_SITE=true` pre-domain crawler guard, and IndexNow pings on `/admin` publish.

## Design System (Source of Truth: `src/lib/styles/tokens.css` & `base.css`)
- **Layout:** 1:3 sticky left identity/selector anchor (`LeftAnchor.svelte`) + 2:3 dynamic right stage. No top navigation bar.
- **Color Combo:** **Slate & Terracotta** in light mode, **Obsidian & Amber** in dark mode, driven via CSS `light-dark()` and `<meta name="color-scheme">` in `src/lib/styles/tokens.css`. Never pass non-color values to `light-dark()`.
- **Typography:** Self-hosted variable fonts via `@fontsource-variable/*` (`Sora Variable` headings, `Plus Jakarta Sans Variable` body, `JetBrains Mono Variable` micro metadata).
- **Icons:** **Hugeicons** (`@iconify-json/hugeicons`) compiled at build time via `unplugin-icons` (`~icons/hugeicons/*`) for both UI icons and brand marks (GitHub, LinkedIn).
- **Anti-patterns to avoid:** No tech-stack pill clouds, no fake blog/telemetry widgets, no public `/admin` link, no location callouts, no interactive Sanakenno mini-game.

## Coding, CMS & Cloud Run Invariants
1. **Use Svelte 5 Runes only** (`$props`, `$state`, `$derived`, `$effect`, `{@render children()}`). Do not introduce Svelte 4 syntax (`export let`, `<slot>`, `on:click`).
2. **Keep files small and focused** (~40–200 lines). Never collapse schemas, storage, SEO, or UI into monolithic files; place admin sub-editors in `src/lib/components/admin/`.
3. **Modern Web Standards & Browser Support:** Keep `@layer` ordering (`reset, tokens, base, layout, components, utilities`), no `*` global resets, native `<dialog>` for modals/lightboxes, `:focus-visible` outlines, and `prefers-reduced-motion` guards. Target **Baseline Widely Available** features by default; allow Newly Available features (`light-dark()`, View Transitions, `<dialog closedby>`) with progressive enhancement or lightweight custom fallbacks (≤20 lines, zero polyfill dependencies).
4. **Backward-Compatible Schema Evolution:** Because `main` deploys directly to prod, every new or changed field in `src/lib/schemas/content.ts` MUST remain backward-compatible with `src/lib/schemas/fixtures/legacy-prod-v1.json` (use `.default(...)` or `z.preprocess(...)`). Keep per-document `safeParse` resilience in `FirestoreContentStore` so one malformed doc never crashes `/` or `/admin`.
5. **Public Draft, Hidden Section & Secret Hygiene:** Filter `published === true` and respect `profile.sections` (`projects`, `stack`, `contact`; overview `/` is always visible) server-side in `src/routes/(public)/[[lang=lang]]/+layout.server.ts` so drafts and hidden sections never leak into SSR HTML, `/__data.json`, JSON-LD, or `/sitemap.xml`, and disabled paths (plus `/api/altcha` and `POST /contact` when messaging is off) return `404`. Keep `messages/{id}` excluded from `SiteContent` so private contact messages never appear in public responses. Never expose `ADMIN_EMAIL` on unauthenticated pages.
6. **Admin Defense-in-Depth & Fresh Reads:** Call `requireAdmin(locals)` in every `/admin` `load` and `action`. Read authoritative state via `getFreshSiteContent()` before mutating, invalidate cache with `invalidateContentCache()`, and `await` outbound notifications (`notifySearchEngines(...)`, `notifyTelegram(...)`) with bounded timeouts — never fire-and-forget `void` on Cloud Run's request-scoped CPU.
7. **Media Lifecycle & Limits:** Validate image counts before uploading, verify image magic bytes in `uploader.ts`, and always clean up orphaned blobs with `deleteImageAsset(url)` on image removal, project/photo deletion, or failed saves. Keep `BODY_SIZE_LIMIT=6M` aligned with the 5 MiB upload cap.
8. **CI Single Source of Truth & Cloud Run Reserved Paths:** Put all verification steps in `.github/workflows/verify.yml` (called by both `ci.yml` and `deploy.yml`). Never duplicate verification jobs across workflows. Use `/health` (never `/healthz`, which Google Frontend intercepts with 404 on Cloud Run).

## Definition of Done (Mandatory on Every Task — Without Being Asked)
Apply these rules automatically on every code or config change; the user should not have to ask for tests, docs, or verification:
- **UI & Design Changes:** Edit live Svelte components and `src/lib/styles/` tokens directly (no separate HTML prototype). Verify EN/FI copy, light/dark contrast, and mobile/desktop responsiveness via `pnpm verify`.
- **Bug Fixes:** Add a regression test (Vitest unit test or Playwright E2E test) covering the bug alongside the fix so it cannot recur.
- **New Features:** Add unit tests for new server, schema, or pure logic and Playwright E2E coverage for new user-visible flows (extending `tests/e2e/a11y-responsive.spec.ts` when adding new routes).
- **Feature Changes & Refactors:** Update or remove obsolete tests, dead code, and unused env vars cleanly; keep `legacy-prod-v1.json` parsing green.
- **Documentation Sync:** Automatically update `README.md`, `.env.example`, and `AGENTS.md` whenever env vars, deployment flags, routes, schemas, or architectural invariants change (leave docs untouched for purely internal refactors).
- **Verification Gate:** Run `pnpm verify` and confirm every step passes **before reporting any task complete** — not only before commits or PRs:
```bash
pnpm verify
```
`pnpm verify` executes: `pnpm lint` (Biome) → `pnpm check` (`svelte-check`) → `pnpm test:unit` (Vitest, including legacy schema & `FirestoreContentStore` contracts) → `pnpm build` → `pnpm test:e2e` (Playwright public, SEO, admin, responsive overflow, and `@axe-core/playwright` WCAG A/AA checks). Never merge or push to `main` if any step fails.
