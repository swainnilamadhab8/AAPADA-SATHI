# Architecture notes

## Current boundaries

The frontend is a Vite and React application. Route pages compose feature components and call service modules for API and domain work. Shared citizen state is held in focused React Context providers; form and view-only state stays near the page or component that owns it.

The staff portal is kept under `src/staff/` with its own route tree, auth context, service layer, components, types, and stylesheet. Keep citizen and staff authentication and data access separate.

The backend helpers for AI, evidence review, multipart parsing, locations, and local storage are separate modules. `server/index.mjs` still contains the HTTP server, middleware-like checks, and most citizen/staff endpoint handlers in one large request dispatcher.

## Naming

- React components, page components, and layouts: PascalCase filenames and exported component names.
- Services, hooks, route helpers, and utility functions: camelCase filenames.
- Feature-local types and helpers should stay with their feature unless shared by multiple features.

## State

React Context is used for cross-page state (authentication, language, alerts, shelters, connectivity, accessibility, and recovery). Prefer local React state for page-specific forms and transient UI. Add a state library only if shared workflows become difficult to follow with the current contexts.

## Errors

Services currently use a mix of result objects, thrown errors, cached results, and demo fallbacks. Preserve those user-facing offline behaviors when refactoring. A future API-client cleanup should standardize HTTP status handling and safe error messages without hiding failed writes behind demo data.

## API growth plan

For the next backend refactor, split `server/index.mjs` by API area (auth, citizen reports, staff operations, reference data) behind a shared request context for sessions, database access, uploads, and response helpers. Keep authorization checks at the server boundary. Move and verify one route group at a time; do not change response shapes during extraction.

## Environment and storage

`.env.example` documents local settings. Keep actual `.env` values outside version control. `VITE_*` configuration is visible to browsers and must never hold passwords or private API keys.

The local store writes JSON records and uploaded photos to the project folder. That is useful for a prototype but is not durable multi-instance hosting storage. A hosted deployment needs a persistent database and object storage, plus production cookie, origin, and secret configuration.
