# TryFirst by G2T — V1 practice + Link Guard V2

**Practise here. Go online with confidence.**

TryFirst is a mobile-first Progressive Web App (PWA) for Ugandan university and tertiary students to practise high-stakes digital decisions safely offline—covering forwarded internship offers, class assignment submissions and passphrases, and mobile money payment checks. Built for the **G2T · GiiT Girls in Tech** team for the **Garage48 Empowering Women Uganda** hackathon (11–13 December 2026).

## Link Guard V2 — protected school links

V2 adds a **school-published protected link** flow on top of V1. A school shares
an opaque `/v/<id>` link or QR code; a student opens a first-party TryFirst check
screen and sees green, pink, amber or unavailable. The destination is contacted
only after the student taps **Continue** on a green result, using a single-use,
two-minute token and a same-origin POST. There is still no student account,
standalone app or manual address comparison.

Also included:

- `/check` — paste or scan a link. Camera permission is requested only after a
  tap. Unknown clean domains are **amber/uncertain, never green**. The check is
  deterministic, local to the browser, and does not open the destination.
- `/admin` — reviewed-school publisher dashboard with exact-host enforcement,
  QR/share links and immediate revocation. Requires `TRYFIRST_PUBLISHER_KEY`
  in production; development demo key is `tryfirst-demo`. Optional
  `TRYFIRST_PUBLISHER_SCOPE` limits a key to specific reviewed institutions.
- Hardened extension V2.0.0 — exact-URL, single-use, per-tab approvals; honest
  copy; no onward action on blocked results; Chrome and Firefox packages.
- Automated policy, lifecycle, auth and extension-parity tests; security
  headers, CSRF, rate limits, `no-store` and `no-referrer`.

Read the full design, security notes, support matrix, test evidence and
60-second demo in **[`docs/V2_MOBILE_LINKS.md`](docs/V2_MOBILE_LINKS.md)**.
The student-facing data summary is in
**[`docs/PRIVACY_LINK_GUARD.md`](docs/PRIVACY_LINK_GUARD.md)**.

### V2 quick start

```bash
npm install
npm run dev
# open http://localhost:3000/admin (key: tryfirst-demo in development)
# green demo: http://localhost:3000/v/demo-green-class-portal
# checker:    http://localhost:3000/check
npm run build:extension   # build/extension-chrome, build/extension-firefox + ZIPs
```

Demo fixtures cover green, blocked, expired and revoked states. Revoking the
green fixture in the dashboard demonstrates immediate effect on the next open.
Firefox Android is packaged but **not device-tested**; the extension is a
warning gate, not a network firewall. See the support matrix for exactly which
navigations can be stopped before a request.

---

## Supported Environment & Commands

- **Node.js**: `v22.x` (tested on `v22.23.5`)
- **Package manager**: `npm` (`v10.9.9`)

```bash
# 1. Install dependencies
npm install

# 2. Type-check and validate scenario graphs
npm run typecheck

# 3. Run state, policy, lifecycle, auth and extension-parity tests
npm test

# 4. Run development server (port 3000)
npm run dev

# 5. Build production PWA bundle (validates all 6 scenarios + generates offline pack)
npm run build

# 6. Build Chrome and Firefox extension folders plus ZIPs
npm run build:extension

# 7. Serve production preview for Service Worker & offline testing (port 3000)
npm run preview
```

### Link Guard V2 environment

Copy `.env.example` to `.env` for local overrides. Production requires at least
`TRYFIRST_PUBLISHER_KEY` and a stable `TRYFIRST_LINK_SECRET`; set
`TRYFIRST_PUBLIC_ORIGIN` when behind a reverse proxy. Development defaults to a
demo publisher key (`tryfirst-demo`), demo fixtures and a random per-process
link secret. `GEMINI_API_KEY` is optional and is never used for link verdicts.

- Chrome/Edge: `chrome://extensions` → Developer mode → Load unpacked →
  `build/extension-chrome`.
- Firefox desktop: `about:debugging` → This Firefox → Load Temporary Add-on →
  `build/extension-firefox/manifest.json`.
- Firefox Android: packaged but **not device-tested**. See the support matrix in
  `docs/V2_MOBILE_LINKS.md` for installation and coverage limits.

---

## Offline Verification & Practice Pack Testing

Service workers require either `localhost` or `HTTPS`. Verify cold offline reloads against the production build:

1. Build and serve the production preview:
   ```bash
   npm run build && npm run preview
   ```
2. Open `http://localhost:3000/packs` in Chromium/Chrome.
3. Click **Download Offline Pack** (`v1.0.0`) and wait until status reads **Verified offline ready** with verified byte size.
4. Close or open a deep link such as `http://localhost:3000/mission/internship-a`.
5. Disable network connectivity in DevTools (`Network -> Offline`) or Playwright context (`setOffline(true)`), then reload the page.
6. Complete the mission, open the receipt, and confirm all state persists locally in IndexedDB.
7. To verify resilient updates, click **Test Failed Update (Keeps Old Pack)** on `/packs` and confirm the previously verified pack stays active.

### Browser Limitations
- In restricted private/incognito sessions where IndexedDB is blocked, TryFirst switches automatically to an in-memory fallback and displays a clear notice that progress is kept for the current tab only.
- iOS Safari does not fire `beforeinstallprompt`; the in-app install button displays **Add to Home Screen** instructions instead.

---

## Demo Mode & Reset

- Open `/demo` for live pitches. Demo attempts are stored under the isolated `ns_demo` namespace.
- Demo previews of independent cases (`internship-b`, `assignment-b`, `payment-b`) never consume a learner profile's fresh eligibility.
- Click **Reset Demo Seed** on `/demo` to clear demo history without touching learner profiles or Facilitator device totals (`/facilitator`).

---

## How to Author a New Scenario Case

1. Open `src/engine/scenarios.ts` and add a new entry implementing `ScenarioDefinition` (`src/engine/types.ts`).
2. Supply completely fictional fixtures (`forwardedMessage`, `directoryListings`, `assignmentPortal`, or `wallet`) and bundled local `MockDocumentAsset` previews (`assets`).
3. Define every step's `permittedActions`, `nextStates`, `isTerminal`, `outcomeType`, `requiresReceipt` (mandatory for terminal success steps), and 3-tier offline `hints` (`guidingQuestion`, `evidencePointer`, `explanation`).
4. Run `npm run build` or `npx tsx scripts/validate-scenarios.ts` to verify there are zero duplicate IDs, broken transitions, missing assets, or unreachable success states.

---

## Handover Documents

- `docs/V2_MOBILE_LINKS.md` — Link Guard V2 architecture, security, support matrix, test evidence and 60-second demo
- `docs/PRIVACY_LINK_GUARD.md` — Student-facing privacy notice for protected links, checker and extension
- `docs/FIELD_TEST_SHEET.md` — Blank observation sheet & field interview protocol
- `docs/PRESENTER_SCRIPTS.md` — Timed 90-second opening & 3-minute final pitch scripts + shipped status
