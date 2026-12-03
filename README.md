# Aapada Sathi (Odisha Disaster Connect)

**Aapada Sathi** is a bilingual (**English + Odia**), offline-first, voice-accessible disaster preparedness, emergency reporting, and staff triage platform built for citizens and disaster response teams in Odisha.

---

## 1. Problem Statement
During cyclones, floods, and severe weather in Odisha, citizens face language barriers (English-only portals), unstable mobile internet, difficulty navigating complex relief forms, and delayed triage when public hazard reports, personal loss claims, and missing-person complaints mix in a single unprioritized queue.

## 2. Objectives & Scope
- **Accessible Citizen Access**: Provide Guest Mode for immediate public emergency/damage reporting, shelter discovery, disaster maps, and AI Sahayata, alongside authenticated accounts for private personal damage claims and missing-family-member reports.
- **Offline-First & Voice-First**: Queue guest reports (with photo attachments) in IndexedDB when offline and auto-sync upon reconnection; support Odia and English Speech-to-Text and Text-to-Speech.
- **Role-Separated Staff Triage**: Enforce strict separation between **Staff 1 (`Operations Officer`)** for guest public/emergency reports and **Staff 2 (`Administrator`)** for authenticated personal damage/relief and missing-person cases.
- **Human-in-the-Loop AI**: Use AI strictly as an advisory assistant—human review (`requiresHumanReview: true`) is mandatory for every priority recommendation and evidence check.

---

## 3. System Architecture & Technology Stack

- **Frontend**: React 19, TypeScript, Vite 6, Tailwind CSS v4, React Router v7, `lucide-react`, Service Worker (`public/sw.js`), IndexedDB (`odc_offline_db`).
- **Backend**: Plain Node.js HTTP server (`server/index.mjs`, ESM `.mjs`, no Express/TypeScript), `exifr` for EXIF/GPS extraction, native `fetch` for Gemini & Groq APIs.
- **Storage**: Local JSON store (`server/data/db.json`) with atomic temp-file writes (`db.json.tmp`) and rolling backup recovery (`db.json.bak`), plus local disk upload directories (`server/data/uploads/`).
- **Hosting**: Vercel (frontend static + `/api/*` rewrite in `vercel.json`) + Render (Node.js backend).

See [docs/architecture.md](docs/architecture.md) for module boundaries and AI pipeline details.

---

## 4. Citizen & Staff Workflows

### Citizen Workflow
- **Guest Mode (No Login)**: View alerts, cyclone shelters, `/map` (emergency corridor & advisory routing), AI Sahayata chatbot, volunteer/CMRF donation info, and submit public hazard/emergency reports (including offline queueing).
- **Authenticated Mode**: Register/sign in, manage profile, submit personal damage claims (`house_shelter`, `crop_agriculture`, `livestock_poultry`) and missing-person reports, track lifecycle status in **My Reports**, submit additional info when requested, and listen to bilingual **Report Updates** notifications.

### Staff Workflow
- **Staff 1 (`Operations Officer`)**: Reviews guest public damage and emergency assistance reports, confirms/overrides priority, verifies evidence, updates status (`under_review`, `in_progress`, `info_required`, `referred_to_authority`, `resolved`, `closed`), and views incident map/clusters.
- **Staff 2 (`Administrator`)**: Exclusively handles authenticated personal damage/relief applications and missing-person reports.
- **Strict Separation**: Enforced server-side via `isReportAllowedForStaffRole` and `assignedQueueRole`; a report is never assigned to both dashboards simultaneously, and duplicate assignments are blocked (`409 Conflict`).

---

## 5. AI Methodology (AI vs. Deterministic Logic)

| Capability | Implementation Type | Details |
|---|---|---|
| **AI Sahayata Chat** | Generative AI + Fallback | Primary: **Gemini** (`gemini-3.5-flash-lite`); Fallback: **Groq** (`llama-3.3-70b-versatile` via `server/groqClient.mjs`). Offline: deterministic local safety knowledge base (`offlineAiKnowledge.ts`). |
| **Staff AI Summaries, Translation & Classification** | Generative AI + Fallback | Primary: **Groq**; Fallback: **Gemini**. Summarizes reports, translates Odia → English, and suggests categories without overwriting original citizen text. |
| **Priority Recommendation** | Hybrid (Rule Baseline + LLM) | Deterministic rule scoring (`computeRulePriority`) combined with Groq/Gemini assessment (`staffPriorityEngine.mjs`). Server forces `requiresHumanReview: true`. |
| **Image Verification** | Hybrid (Deterministic + Vision AI) | `exifr` extracts EXIF/GPS; SHA-256 + structural bins detect duplicates; C2PA provenance check (`aiAuthenticityDetector.mjs`) flags AI-generated suspicion; Gemini Vision assesses relevance. Missing EXIF is never treated as proof of fraud. |
| **Voice Interaction** | Browser + Cloud API | Browser Web Speech API (`SpeechRecognition` / `speechSynthesis`) with server-side Gemini STT/TTS endpoints (`/api/citizen/voice/transcribe`, `/api/citizen/voice/speak`). |

---

## 6. Key API Endpoints

- **Health**: `GET /api/health`
- **Citizen Auth & Profile**: `POST /api/citizen/auth/register/*`, `POST /api/citizen/auth/login`, `POST /api/citizen/auth/logout`, `GET/PUT /api/citizen/profile`
- **Citizen Reports & Tracking**: `POST /api/citizen/emergency-reports`, `POST /api/citizen/damage-reports`, `POST /api/citizen/missing-persons`, `GET /api/citizen/my-reports`, `GET /api/citizen/reports/:id`, `POST /api/citizen/reports/:id/additional-info`, `GET /api/citizen/notifications`
- **Public Reference & Maps**: `GET /api/citizen/alerts`, `GET /api/citizen/shelters`, `GET /api/citizen/map-layers`, `GET /api/citizen/recovery-reports`
- **AI & Voice**: `POST /api/citizen/ai-sahayata`, `POST /api/citizen/voice/transcribe`, `POST /api/citizen/voice/speak`
- **Staff Operations (Role-Protected)**: `POST /api/staff/auth/login`, `GET /api/staff/reports`, `GET /api/staff/reports/:id`, `POST /api/staff/reports/:id/assign`, `POST /api/staff/reports/:id/case-action`, `POST /api/staff/reports/:id/decision`, `POST /api/staff/reports/:id/priority-override`, `GET /api/staff/evidence-image/:reportId/:fileName`

---

## 7. Security & Privacy
- Passwords hashed with `crypto.scryptSync` + random 16-byte salt; verified with `crypto.timingSafeEqual`.
- HMAC-SHA256 signed `HttpOnly; SameSite=Lax` cookies (`Secure` enabled in HTTPS/production), with `sessionVersion`, expiration, and logout revocation.
- Brute-force and submission rate limiting (`429`), strict CORS allowlist, magic-byte file upload validation (`jpg`, `png`, `webp`), and private evidence access checks.
- API keys (`GEMINI_API_KEY`, `GROQ_API_KEY`) live strictly in server environment variables and are never bundled into `dist/`.

---

## 8. Installation & Deployment

### Local Setup
1. Install Node.js (v20+ recommended) and run `npm install`.
2. Copy `.env.example` to `.env` and add your server-only keys (keep `.env` private; it is excluded by `.gitignore`).
3. Run `npm run dev` to start both the Vite frontend and Node.js backend (`http://127.0.0.1:4000`).
4. Build production frontend assets with `npm run build`.

### Deployment (Vercel + Render)
- **Backend (Render)**: Deploy `node server/index.mjs` (`npm run server`). Configure `NODE_ENV=production`, `SESSION_SECRET`, `GEMINI_API_KEY`, `GROQ_API_KEY`, `STAFF_OPS_PASSCODE`, `STAFF_ADMIN_PASSCODE`, and `CORS_ORIGINS` in Render environment variables.
- **Frontend (Vercel)**: Deploy `npm run build` (`dist/`). `vercel.json` rewrites `/api/:path*` to the Render backend URL.

---

## 9. Known Limitations & Future Scope
- **Storage**: Prototype uses local `server/data/db.json` and disk uploads; multi-instance production scaling requires a managed database (PostgreSQL/MongoDB) and object storage (S3/R2).
- **Prototype Services**: OTP verification (`MOCK_PROTOTYPE`), demo corridor routing (`demoRoutingEngine.ts`), and illustrative map overlays are prototype aids rather than live SMS gateways or government GIS feeds.
- **Demo Walkthrough**: See [docs/hackathon-demo-script.md](docs/hackathon-demo-script.md) for the live hackathon presentation script.
