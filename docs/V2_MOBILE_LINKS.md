# TryFirst Link Guard V2 — protected links for schools

**Status:** implementation complete, automated checks passing, physical-device
extension testing still outstanding. This document records exactly what was
tested and what was not.

## What V2 adds

V2 lets a school publish a **protected link** for a class portal, assignment,
scholarship or fee page. A student who opens or scans the link first sees a
TryFirst check screen. The destination is contacted only after the student taps
**Continue** on a green result.

V2 does **not** create a standalone mobile app. Students do not register, do
not install anything, and never compare web addresses by hand. A school staff
member publishes from a web dashboard; students use an ordinary mobile browser.

The existing V1 practice app, desktop extension, offline packs and scenarios
are unchanged except where the extension was hardened (see below).

---

## 1. Student journey

1. The school shares `/v/<opaque-id>` as a link, a WhatsApp message or a QR
   code. The ID is 144 random bits encoded with base64url; it contains no
   school name, destination or sequence number.
2. Opening the link loads a first-party TryFirst screen. TryFirst reads the
   stored destination and re-runs the deterministic policy; it does **not**
   fetch the destination and does not load any destination script, form or
   tracker.
3. The screen shows exactly one of four outcomes:
   - **Green — Safe to proceed.** The stored destination is on the exact host
     reviewed for that institution and the link is active. One primary action:
     **Continue to class**.
   - **Pink — Not safe to proceed.** The destination fails the host match or a
     structural/scam check. There is **no onward action**; the student can only
     go back or report the link.
   - **Amber — We couldn't confirm this link.** Used by the public checker for
     unknown clean domains. It is never treated as green. The student is told to
     ask their teacher for a new link.
   - **Unavailable / expired / revoked / missing.** No Continue action. The
     message explains that the school must issue a new link.
4. Tapping **Continue** posts a hidden, link-bound token back to TryFirst. The
   server verifies the HMAC signature, the link ID, the two-minute expiry, the
   single-use record and the current expiry/revocation/directory state before
   answering with a `303` redirect to the exact stored destination.
5. Replaying or forwarding the token does not open the destination again.
   Revoking a link takes effect on the next open, even if a green screen is
   already on the student's phone.

### Why an opaque ID and a form POST

The destination never appears in the URL, HTML attributes, analytics or share
text. The browser therefore cannot prefetch, preview or leak it. The Continue
action is a same-origin `POST` with CSRF-resistant single-use state, so a link
preview bot that fetches the page cannot trigger the destination by following a
GET link.

---

## 2. Public link checker (`/check`)

The checker is for links that are *not* protected school links: a forwarded job
offer, a scholarship, a QR code on a poster.

- Paste a message, paste a bare domain, use the clipboard button, upload a QR
  screenshot, or start the camera.
- Camera permission is requested **only after** the student taps **Scan QR**.
  No camera stream starts on page load. The camera stops when the student
  leaves the scanner or the page unmounts.
- Camera scanning requires a secure context (`https:` or `localhost`) and a
  browser with `BarcodeDetector`; otherwise the screen offers QR image upload
  and paste instead.
- QR screenshots are decoded **on-device**. The native `BarcodeDetector` API is
  used when available; Safari and desktop Chromium fall back to a bundled
  pure-JavaScript scanner (`jsqr`). The image is never uploaded. If an image
  contains no readable QR code, the screen asks for a clearer screenshot or a
  pasted link.
- If the pasted or scanned URL is a genuine same-origin `/v/<opaque-id>` link,
  the checker hands it to the protected-link screen instead of rating the
  TryFirst domain. A `/v/` path on any other origin is never trusted.
- The check runs locally with the shared deterministic policy. The page does
  not open the checked URL, does not call an AI model for the verdict, and does
  not contact the destination.
- Only an exact reviewed host produces **green**. A clean but unknown domain is
  **amber/uncertain**, never green. HTTPS alone is never sufficient.
- The result screen says the checker covers only links pasted or scanned here.
  It is not phone-wide monitoring and does not inspect page contents, forms,
  fees, scripts or trackers.

---

## 3. School publisher dashboard (`/admin`)

- Sign-in uses the server-side `TRYFIRST_PUBLISHER_KEY`. The key is never sent
  to the browser, stored in the bundle or logged.
- `TRYFIRST_PUBLISHER_SCOPE` can optionally limit a key to comma-separated
  reviewed institution IDs. When set, the dashboard only lists, creates,
  revokes and issues QR codes for those institutions; other school IDs are
  rejected.
- In development, when no key is configured and demo mode is on, the key is
  `tryfirst-demo` and the login screen shows that hint. Production never exposes
  a key; if no key is configured the dashboard is disabled (`503` on login).
- The browser receives an HttpOnly, SameSite=Strict session cookie. Sessions are
  in memory and reset when the server restarts. Mutations require the
  `x-tryfirst-csrf` header and a same-origin `Origin`; cross-origin requests are
  rejected.
- The publisher chooses only from the reviewed institution directory. The
  destination must use HTTPS, contain no credentials or private data, and match
  the institution's exact reviewed host. A mismatch returns `422`; the
  dashboard cannot override it.
- The directory lives in code (`src/engine/protectedLinks.ts`) and cannot be
  edited from the dashboard. Changing it requires code review.
- Published links can be copied as share text, downloaded as QR SVG, and revoked
  immediately. Expiry is chosen at publish time, must be at least one minute in
  the future and at most 90 days away.
- Demo-only institutions (for example `giit-demo` on `example.com`) are never
  used by the public checker and are excluded when demo mode is off.

### Demo fixtures

Available only in demo mode:

| Path | Result |
| --- | --- |
| `/v/demo-green-class-portal` | Green; Continue redirects to `https://example.com/` |
| `/v/demo-blocked-lookalike` | Pink; no onward action |
| `/v/demo-expired-class-link` | Unavailable (expired) |
| `/v/demo-revoked-class-link` | Unavailable (revoked) |

The fixtures are seeded into the runtime store on first startup. Revoke the
green fixture in the dashboard to demonstrate immediate revocation.

---

## 4. Deterministic policy

`src/engine/protectedLinks.ts` is the shared source of truth for:

- institution directory and exact-host matching;
- HTTPS, credential, IP-literal, punycode, private-host and non-standard-port
  rejection;
- private data in paths/queries (tokens, emails, long numbers, reset/invite
  markers);
- known scam/lookalike signals from `linkGuard.ts`;
- expiry, revocation and unknown-institution state;
- public-checker verdicts.

There is **no AI verdict and no destination fetch**. AI is used only in the
legacy extension's optional company-contact lookup, and that path sends only
the hostname (never the full URL, path, query or continuation token) when a
Gemini key is configured. If the key is absent, the extension uses the local
registry.

The extension has its own JavaScript copy of the rules (`extension/rules.js`)
because MV3 content scripts cannot import the TypeScript bundle. A parity test
runs a fixed URL corpus through both implementations and fails on verdict or
decision drift.

---

## 5. Extension hardening (V2.0.0)

Preserved from V1: the pre-site warning UI, company registry/contact card,
popup, counters and the desktop interaction model.

Changed in V2:

- Approvals are bound to the **exact normalized URL** (fragment stripped), not
  an origin. A green approval for `/class` cannot open `/class/other`.
- Approvals are **single-use**, **per-tab**, and expire after **90 seconds**.
- Click and middle-click/auxclick interception covers same-tab external links
  and modifier/`target="_blank"` activations. New-tab activations open the
  warning page in a new tab.
- TryFirst's own pages (`/check`, `/admin`, `/v/*`) are skipped so students do
  not get a second, contradictory prompt.
- Google search result pages are skipped so search answers are not flagged.
- Links that pass the local check as **safe/real** open normally with no
  warning screen. Unknown/caution links still show a warning; blocked (danger)
  results have **no onward action**.
- The safe back action returns to the previous page, or to a local safe landing
  page when there is no history. No dead end.
- Copy now says the extension checks the **address text only** and does not
  inspect page contents, forms, fees, scripts or trackers.
- The broad `activeTab` permission was removed. Permissions are `storage`,
  `tabs` and `webNavigation`.
- Build output: `npm run build:extension` creates
  `build/extension-chrome/`, `build/extension-firefox/` and both ZIPs.

### Navigation coverage — what is actually stopped

| Navigation type | Coverage | Honest limit |
| --- | --- | --- |
| Left-click on an external `<a href>` in a page | Intercepted by `content.js` before the browser starts the request, when JavaScript receives the event | Pages that block scripts, sandboxed frames, or events the page handles first may bypass the click interception |
| Middle-click / Ctrl/Cmd/Shift-click / `target="_blank"` | Intercepted; opens the warning in a new tab | Same event-timing limits |
| Typed address, bookmark, history, search result | Observed by `webNavigation.onBeforeNavigate`; the tab is redirected to the warning page | **Not a network firewall.** On some browser versions the destination request may already have started before the redirect. The page may have received request metadata; TryFirst cannot guarantee it received no request |
| Form submission, `location.href` from script, meta refresh, service-worker navigation | Best-effort only via `onBeforeNavigate` | Same limit; script-driven navigations may complete before the gate |
| Downloads (`<a download>`) | Not intercepted | A downloaded file is not opened by the extension |
| Non-HTTP(S), `file:`, `chrome:`, extension pages | Not checked | Outside the guard's scope |
| In-app browsers (WhatsApp, Facebook, Gmail) | Not covered | They do not load browser extensions |
| Firefox Android | Packaged, not device-tested | See below |

The extension is a warning gate, not an antivirus or a network proxy. It cannot
inspect a page that has already loaded, and it cannot guarantee zero network
contact for typed/navigated URLs. This is why the protected-link path uses a
first-party check page and a token-bound Continue, rather than relying on the
extension.

### Platform coverage matrix

| Environment | What is delivered | Boundary |
| --- | --- | --- |
| Desktop Chrome / Edge / Brave | V2.0.0 unpacked package and ZIP; static checks, unit tests, exact-approval tests | Not loaded manually in a real browser profile in this environment; run the install checklist below before claiming desktop end-to-end coverage |
| Firefox desktop | MV3 `background.scripts` package and ZIP | Load temporarily via `about:debugging`; same untested end-to-end caveat |
| Firefox Android | Compatible package built from the shared checks | Installation, signing and real-device behavior **untested** |
| Safari on iPhone/iPad | Protected links and responsive `/check` open directly in Safari | No Safari extension; an iOS app package is out of scope |
| Chrome on Android/iOS | Protected links and responsive `/check` | Mobile Chrome cannot install this desktop extension |
| WhatsApp, SMS, email, in-app browsers | Protected links lead to TryFirst first | Ordinary external links bypass the checker unless a supported extension intercepts them |
| Home-screen shortcut | Opens the responsive web app | Does **not** expand protection or mean phone-wide monitoring |

### Firefox Android packaging

`npm run build:extension` writes a Firefox MV3 build whose background is a
`background.scripts` event page rather than a Chrome service worker. The same
`background.js` detects whether `importScripts` exists, so one source file
serves both builds.

**Not tested on a physical Android device or emulator.** Installation of
arbitrary add-ons on stable Firefox for Android is restricted; a signed package
published to addons.mozilla.org or a custom extension collection is normally
required. No signing or store submission was performed here. Treat Firefox
Android as packaged-but-untested.

---

## 6. Security and privacy

| Control | Implementation |
| --- | --- |
| Transport assumptions | HTTPS required for publishing; production should terminate TLS and set `TRYFIRST_PUBLIC_ORIGIN` |
| Link IDs | 144-bit `crypto.randomBytes(18)` base64url; validated against a strict pattern |
| Continue tokens | HMAC-SHA256 over link ID + random `jti` + expiry; 2-minute TTL; timing-safe compare; single-use server record |
| Publishing host match | Exact reviewed host; subdomains only with an explicit `allowSubdomains` flag (none enabled by default) |
| Admin auth | Server-held publisher key, in-memory sessions, HttpOnly SameSite=Strict cookie, 8-hour max age |
| CSRF | Same-origin check plus `x-tryfirst-csrf` header on every mutation; logout also checks origin |
| Rate limits | Login 10 / 5 min per IP; public resolve 120 / min per IP; continue 30 / min per IP; create/revoke 30 / min per session |
| Caching | `no-store` on `/api/*`, `/v/*`, `/check`, `/admin` |
| Headers | `Referrer-Policy: no-referrer`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, restrictive CSP, `frame-ancestors 'none'` |
| CSP and Continue | `form-action` is intentionally omitted because it would also block the approved cross-origin `303`. The page has exactly one token-bound same-origin form; all scripts remain `'self'` |
| Camera | `Permissions-Policy: camera=(self)`; permission requested only after an explicit scan tap; stream stopped on exit |
| Logs | Tokens, publisher keys, destination URLs and continuation state are never logged. Startup logs list only demo paths |
| AI minimization | Optional company lookup sends only the inspected hostname plus a bounded company hint, never the path/query/fragment or token |
| Data at rest | Runtime JSON contains destination URLs by design; protect the file and back it up like any school record. It is git-ignored |
| Demo isolation | Demo institution is `demoOnly`; public checker excludes demo entries; production requires `TRYFIRST_DEMO_MODE=false` (or no demo flag) and an explicit publisher key |

### Privacy notice (student-facing summary)

TryFirst checks the **address text** of a link. It does not open the destination
before a green result and an explicit Continue. It does not read page contents,
forms, fees, scripts or trackers. It does not ask students to register, and it
does not sell or share student data. The public checker runs locally in the
browser; only ordinary page requests reach the TryFirst server, and those
requests are rate-limited and marked `no-store`.

School publishers see the destinations they published and who published or
revoked them. The server operator must protect the runtime store and publisher
key. Optional AI company lookup sends a hostname, not a full link, and only when
the deployment owner configures a Gemini key.

The full notice is in `docs/PRIVACY_LINK_GUARD.md`.

---

## 7. Data storage and migration

- Runtime file: `data/protected-links.json` (override with
  `TRYFIRST_LINK_STORE`).
- Schema: `schemaVersion: 1`, an `updatedAt` timestamp and a `links` array.
- Writes are atomic: temp file plus rename, with a Windows copy fallback.
- The store is single-process. Do not run multiple writers against the same
  file. For a real pilot, move to Postgres/SQLite with a migration that reads
  `schemaVersion` and maps each link field one-to-one.
- The file is git-ignored. Demo fixtures are recreated at startup in demo mode;
  published links persist until the file is removed.
- Back up the file before upgrading. A schema mismatch fails closed at startup
  rather than silently dropping links.

---

## 8. Configuration

| Variable | Default | Purpose |
| --- | --- | --- |
| `TRYFIRST_PUBLISHER_KEY` | `tryfirst-demo` in dev only | Publisher dashboard access. Required in production |
| `TRYFIRST_PUBLISHER_SCOPE` | unset (all reviewed institutions) | Optional comma-separated institution IDs this key may manage |
| `TRYFIRST_LINK_SECRET` | random per process | HMAC key for Continue tokens. Set a stable secret in production |
| `TRYFIRST_PUBLIC_ORIGIN` | request origin | Public origin used in share links, QR codes and same-origin checks behind a proxy |
| `TRYFIRST_LINK_STORE` | `data/protected-links.json` | Runtime store path |
| `TRYFIRST_DEMO_MODE` | on in dev, off in production | Seeds demo fixtures and allows the demo institution/key hint |
| `APP_URL` | request origin | Public app URL used for legacy extension downloads and API base |
| `GEMINI_API_KEY` | unset | Optional legacy company lookup; V2 verdicts never use AI |

`TRYFIRST_LINK_SECRET` must be stable across restarts in production. If it
changes, every outstanding Continue token becomes invalid (links can be checked
again, which is safe but inconvenient).

---

## 9. Tests and evidence

Test environment (12 December 2026):

- Windows 11 Pro 10.0.22621, Node.js 24.17.0, npm 11.13.0.
- Microsoft Edge 158.0.4370.61 (headless and the in-app Chromium browser).
- No physical iOS or Android device, emulator, Firefox Android device or
  screen reader was available.

Automated:

- `npm test` — 39 tests at the time of writing: scenario/state/storage suite,
  protected-link policy, same-origin protected-link routing, link service
  lifecycle, admin auth (including institution scope), extension exact
  approvals/parity/manifest.
- `npm run typecheck` — TypeScript project check.
- `npm run build` — validates all six scenarios, writes offline pack
  `v1.0.0`, and completes the production PWA build.
- `npm run build:extension` — copies source, writes the Firefox manifest,
  validates file collection and produces both ZIPs.

API smoke test performed against the development server:

- green fixture returns `200`, `green`, no `destinationUrl`, `no-store`,
  `no-referrer`;
- blocked fixture returns `blocked` (scam signal);
- missing ID returns `unavailable` (`link_missing`);
- cross-origin login `403`; bad key `401`; missing CSRF `403`;
- create `201`; host mismatch `422`; revoke `200`;
- Continue `303` to exactly `https://example.com/`;
- token replay returns to the check page with `notice=invalid_token`;
- revoked link's public view is `unavailable` with no token.

Browser smoke test (desktop Chromium via the in-app browser):

- `/v/demo-green-class-portal` renders green, no console errors, Continue
  posts and redirects correctly after the CSP fix;
- `/check` green, uncertain and blocked states render; uncertain and blocked
  have no onward link;
- malformed pasted text shows the "No web link was found" error without a
  result;
- with `navigator.onLine=false`, `/check` shows the offline state ("We couldn’t
  confirm this link"), offers Try again, and does not reuse an earlier result;
- a generated QR PNG for `https://unknown-scholarship.example/apply` was
  uploaded directly into the file input and decoded locally with the `jsqr`
  fallback (the test browser had no `BarcodeDetector`), producing the uncertain
  screen with zero onward links;
- clicking Scan QR in the same browser without `BarcodeDetector` shows the
  camera-unavailable message and keeps image upload and paste available;
- `/admin` login and dashboard render; fixtures and published links list;
- Lighthouse accessibility 100 and best-practices 100 on the green screen,
  `/check` and `/admin` (SEO 80 only because the SPA has no `robots.txt`).

Mobile-width test (headless Edge with CDP device emulation, not a physical
device):

- 320 px and 390 px viewports: `innerWidth === scrollWidth`, zero elements
  overflowing horizontally on green, `/check`, uncertain and `/admin`;
- at 320 px, Continue still redirects to `https://example.com/`;
- screenshots were captured for each state.

Network trace (headless Edge CDP, controlled fixtures):

- green fixture: **zero** requests to `example.com` before Continue; the only
  API call was `/api/public/links/demo-green-class-portal`; after Continue the
  browser navigated to `https://example.com/` (and loaded its own `s.js`);
- blocked fixture: **zero** requests to `attacker.test`; the page had only
  Go back and Report link.

Not tested / not claimed:

- physical Firefox Android installation or behavior;
- loading the Chrome/Firefox extension in a real browser profile end-to-end
  (static checks, unit tests and packaging only);
- physical iOS Safari or Android Chrome device testing;
- camera/QR behavior on a real phone;
- multi-instance/concurrent write safety of the JSON store;
- real school DNS or production proxy/TLS setup;
- 200% browser zoom and screen-reader announcements on a physical device
  (Lighthouse accessibility passed, and focus/aria-live handling is present).

---

## 10. 60-second demo

**Before the demo:** `npm run dev`, open `http://localhost:3000/admin`, sign in
with name `Demo Teacher` and key `tryfirst-demo`. Keep a second tab on
`/v/demo-green-class-portal`.

1. **0:00–0:10 — Problem.** "A student gets a class link on WhatsApp. The
   address looks plausible. Opening it can leak data or lead to a fee trap."
2. **0:10–0:25 — Green path.** Show `/v/demo-green-class-portal`. Point out:
   opaque URL, school name, exact host, one action. Tap **Continue**; it opens
   `https://example.com/`. Say: "The destination was not contacted until this
   tap. The token is single-use and expires in two minutes."
3. **0:25–0:35 — Revocation.** In the dashboard, revoke the green fixture. Reload
   the green tab. It is now unavailable, with no Continue action.
4. **0:35–0:45 — Blocked path.** Open `/v/demo-blocked-lookalike`; show the pink
   screen and that there is no onward action.
5. **0:45–0:55 — Public checker.** Open `/check`; run **Unknown scholarship**
   (amber, not green) and **GiiT look-alike** (pink). Say: "Unknown is never
   green; only an exact reviewed host is."
6. **0:55–1:00 — Scope.** "No student app, no account. The checker is not
   phone-wide monitoring, and the extension is a warning gate, not a network
   firewall."

Reset for the next run: restart the dev server with an empty
`data/protected-links.json` (or delete the file) to restore the green fixture.

---

## 11. Build, install and rollback

```bash
npm install
npm run typecheck
npm test
npm run build                 # V1 PWA + scenario validation
npm run build:extension       # Chrome/Firefox folders + ZIPs
npm run dev                   # development server on :3000
```

- **Chrome/Edge:** `chrome://extensions` → Developer mode → Load unpacked →
  `build/extension-chrome`.
- **Firefox desktop:** `about:debugging` → This Firefox → Load Temporary
  Add-on → `build/extension-firefox/manifest.json`.
- **Firefox Android:** package exists, but installation and behavior are
  untested; see the limitation above.

**Rollback:** stop the server, restore `data/protected-links.json` from backup
(or remove it to start with demo fixtures only), check out the previous
extension build, and restart. Because V2 adds routes rather than replacing V1
screens, reverting the server and uncommitted V2 files returns the app to the
V1 behavior without a data migration. Do not delete the store while the server
is running.

---

## 12. Known limitations

- The JSON store is single-process; no distributed locking.
- In-memory admin sessions and Continue-token state reset on restart. Links and
  revocations persist; outstanding Continue tokens do not.
- The extension cannot stop every request before it starts. Only the protected
  link flow gives the strong "no destination contact before Continue" property,
  because the destination is not in the page at all.
- Firefox Android and real-device extension behavior need a pilot test before
  any support claim.- The public checker uses a reviewed directory, not a live threat feed. Unknown
  clean domains stay uncertain by design.
- Translation drafts for Luganda and Swahili are in
  `src/i18n/linkGuardStrings.ts`. They are **not wired into the UI** and require
  native-speaker review before release; English remains the source of truth.
