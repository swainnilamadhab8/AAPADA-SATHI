# Aapada Sathi — Hackathon Demonstration Script

> Use synthetic demonstration data only. Never enter real citizen Aadhaar numbers, phone numbers, or missing-person details during a public demo.

1. **Open Aapada Sathi in Guest Mode**
   - Navigate to `/` without signing in. Point out the online/offline status bar, Disaster Alerts, Cyclone Shelters, and Emergency Map.
2. **English-to-Odia Language Switching**
   - Toggle the header language switcher to **ଓଡ଼ିଆ** and show instant translation across navigation, safety guides, and report forms.
3. **Voice Assistance & AI Sahayata**
   - Open `/ai-sahayata` (AI Sahayata), demonstrate the large Voice Conversation Mode microphone button, switch to typing or ask a cyclone/shelter question in English or Odia, and play back the response with Text-to-Speech.
   - Mention an urgent emergency keyword (e.g. `"trapped in flood"`) to show instant `112`/`108`/`1070`/`1077` emergency guidance appearing immediately without waiting for AI.
4. **Submit a Guest Public Damage / Emergency Report**
   - Open `/emergency-report`, select *Fallen Tree / Blocked Road*, enter synthetic location `"Puri Bus Stand"`, attach a sample photo, and submit.
5. **Show AI Classification & Priority Recommendation**
   - Note the generated `ODC-EMG-...` reference ID and explain that backend rule + Gemini/Groq priority scoring classifies it under `Emergency assistance` with `requiresHumanReview: true`.
6. **Open Staff 1 Dashboard (`/demo-staff/login`)**
   - Sign in as Staff 1 (`OPS001`), open **Guest Reports** / **Priority Queue**, and show the newly submitted guest report sorted by priority.
7. **Demonstrate Human Review**
   - Open the report detail page, inspect EXIF/relevance verification (showing 3-way metadata status), accept the case, add a review note, and update status to `In Progress` or `Resolved`.
8. **Log In as a Citizen**
   - Return to `/login` and sign in with a synthetic citizen account.
9. **Submit a Personal Damage Report**
   - Open `/damage-report` (or `/personal-loss`), select *House & Shelter Damage*, fill synthetic details, and submit.
10. **Open Staff 2 Dashboard**
    - Sign in as Staff 2 (`ADMIN001`) in a separate session/window. Show that Staff 2 sees the personal damage report while Staff 1 **cannot** access it (strict separation).
11. **Missing Family Member Report Routing**
    - Submit a synthetic missing-person report via `/missing-person` as the logged-in citizen and verify it routes exclusively to Staff 2 (`Administrator`).
12. **Citizen Report Tracking & Bilingual Notifications**
    - Have Staff 2 update the report status (`Request Info` or `Resolved`), then open `/my-reports` and `/alerts` (*Report Updates* tab) as the citizen to show status lifecycle, staff review notes, and Odia/English TTS notifications.
13. **Offline Mode Demonstration**
    - In DevTools → Network → **Offline**, submit a guest emergency report on `/emergency-report`. Show **"Saved Offline on Device"** with local temp ID (`LOCAL-EMG-...`) and the notice that it is not yet visible to staff. Reload the page while offline to show persistence, then restore **Online** to show automatic synchronization and the confirmed `ODC-EMG-...` server ID.
