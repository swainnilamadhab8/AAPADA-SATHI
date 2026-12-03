# Architecture & AI Technical Notes

## 1. Application Boundaries
- **Citizen Frontend (`src/`)**: Vite + React 19 + TypeScript application. Shared state is managed via React Context (`AuthContext`, `LanguageContext`, `ConnectivityContext`, `AlertsContext`, `SheltersContext`, `AccessibilityContext`).
- **Staff Portal (`src/staff/`)**: Isolated route tree (`/demo-staff/*`), auth context, and API service layer.
- **Backend (`server/`)**: Plain Node.js HTTP server (`server/index.mjs`) with dedicated modules for AI (`aiEngine.mjs`, `groqClient.mjs`, `staffAiAssistant.mjs`, `staffPriorityEngine.mjs`, `staffAnalyticsEngine.mjs`, `staffClusterEngine.mjs`), evidence forensics (`aiAuthenticityDetector.mjs`), multipart parsing (`multipart.mjs`), and atomic JSON persistence (`store.mjs`).

## 2. Database & Reliability (`server/store.mjs`)
- `saveDb(db)` writes to `server/data/db.json.tmp`, refreshes `server/data/db.json.bak`, and atomically renames `db.json.tmp` to `db.json`.
- `loadDb()` preserves any corrupted `db.json` as `db.json.corrupt.<timestamp>` and automatically restores from `db.json.bak` rather than overwriting data with empty seed records.
- Concurrent report submissions use `makeUniqueId` (`Date.now()` + `crypto.randomBytes(3)`) and `clientRequestId` deduplication.

## 3. Offline-First Architecture
- **Service Worker (`public/sw.js`)**: Caches the app shell and Vite asset chunks for offline navigation.
- **IndexedDB Queue (`src/services/offlineQueueService.ts` & `ConnectivityContext.tsx`)**: Stores queued guest reports and photo `Blob` attachments locally, recovers interrupted `SYNCING` items back to `PENDING_SYNC` after browser refresh, auto-syncs on `online` events, and preserves `clientRequestId` to prevent duplicate server submissions.

## 4. AI Pipeline (AI vs. Deterministic Logic)
- **Hybrid Chat & Staff AI**:
  - Citizen **AI Sahayata** uses Gemini (`gemini-3.5-flash-lite`) primary with Groq (`llama-3.3-70b-versatile`) fallback, plus immediate client-side emergency keyword detection (`detectEmergencyKeywords`) so life-safety numbers (`112`, `108`, `1070`, `1077`) appear without waiting for AI latency.
  - **Staff AI** uses Groq primary with Gemini fallback for summaries, category suggestions, Odia-to-English translation, and priority explanations.
- **Mandatory Human-in-the-Loop**: `staffPriorityEngine.mjs` combines deterministic rule scoring (`computeRulePriority`) with LLM output and enforces `requiresHumanReview: true` server-side regardless of model output.
- **Evidence Verification**: `exifr` extracts EXIF/GPS metadata (3-way distinction: `metadata_available`, `metadata_missing`, `metadata_stripped_or_unsupported`); SHA-256 + structural bins detect duplicates; C2PA provenance inspection flags AI-generated suspicion; Gemini Vision checks damage relevance. Missing EXIF metadata never marks a report as fake.
