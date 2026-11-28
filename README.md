# Odisha Disaster Connect

Odisha Disaster Connect is a prototype with a citizen-facing disaster support app and a separate staff operations portal.

## Run locally

1. Install Node.js and run `npm install` in this folder.
2. Copy `.env.example` to `.env` only if you need local settings. Keep `.env` private.
3. Run `npm run dev`. This starts the Vite website and the local Node API; keep the terminal open.
4. Open the `Local` URL printed by Vite. The staff sign-in page is at `/demo-staff/login`.

The standalone `npm run server` command starts only the API. Avoid starting it if the API is already running on the configured port.

## Project layout

- `src/pages/` — citizen route pages.
- `src/components/` — reusable citizen UI grouped by feature.
- `src/context/` — shared citizen state such as connectivity, alerts, and shelters.
- `src/services/` — API calls and domain logic used by pages and components.
- `src/staff/` — isolated staff portal, including its own pages, services, state, and styles.
- `src/routes/` — citizen route paths and route helpers.
- `src/i18n/` — English and Odia translations.
- `server/` — Node API, AI/evidence helpers, and local data store.
- `scripts/` — local development startup helpers.

Components use PascalCase filenames. Services, hooks, and utility modules use camelCase filenames.

## Configuration

Server-only settings belong in `.env` and must not use the `VITE_` prefix. Vite-prefixed values are included in browser code, so they must not contain secrets. `.env.example` is safe to share and contains placeholders only.

Common server settings include `PORT`, `SESSION_SECRET`, `STAFF_ADMIN_PASSCODE`, `STAFF_OPS_PASSCODE`, `GEMINI_API_KEY`, and `LOCAL_AI_DETECTOR_URL`. Optional tuning settings include AI timeouts, GPS review thresholds, and `ASSISTANCE_CONTACTS_JSON`.

The frontend accepts public configuration such as `VITE_API_BASE_URL`, `VITE_AI_CHAT_API_URL`, `VITE_AI_PHOTO_API_URL`, `VITE_LOCATION_DIRECTORY_URL`, and `VITE_GEOCODING_API_URL`.

## Current prototype limits

The API stores records in `server/data/db.json` and evidence files in `server/data/uploads/` during local development. This storage is for a local prototype; use a persistent database and object storage before hosting real reports. The backend is currently one large HTTP server module, so route extraction should be done incrementally with workflow checks.

Do not use real citizen or missing-person information in a public demo. Staff prototype sign-in and seeded data are not production authentication or government data services.

## Deployment notes

The Vite frontend can be built with `npm run build` into `dist/`. The current Node server is not a Vercel Function and its local file storage is not suitable for persistent hosted records. See [docs/architecture.md](docs/architecture.md) before choosing a full-stack host.
