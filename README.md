# TryFirst V1 by G2T

**Practise here. Go online with confidence.**

TryFirst is a mobile-first Progressive Web App (PWA) for Ugandan university and tertiary students to practise high-stakes digital decisions safely offline—covering forwarded internship offers, class assignment submissions and passphrases, and mobile money payment checks. Built for the **G2T · GiiT Girls in Tech** team for the **Garage48 Empowering Women Uganda** hackathon (11–13 December 2026).

---

## Supported Environment & Commands

- **Node.js**: `v22.x` (tested on `v22.23.5`)
- **Package manager**: `npm` (`v10.9.9`)

```bash
# 1. Install dependencies
npm install

# 2. Type-check and validate scenario graphs
npm run typecheck

# 3. Run pure state, award, replay, and isolation unit tests
npm test

# 4. Run development server (port 3000)
npm run dev

# 5. Build production PWA bundle (validates all 6 scenarios + generates offline pack)
npm run build

# 6. Serve production preview for Service Worker & offline testing (port 3000)
npm run preview
```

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

- `docs/FIELD_TEST_SHEET.md` — Blank observation sheet & field interview protocol
- `docs/PRESENTER_SCRIPTS.md` — Timed 90-second opening & 3-minute final pitch scripts + shipped status
