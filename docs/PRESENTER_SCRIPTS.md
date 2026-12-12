# TryFirst V1 — Presenter Scripts & Handover

## 1. 90-Second Opening Pitch

- **0:00 – 0:20 (The Student & Decision):**
  "Meet Amina, a second-year computer science student in Kampala. A classmate forwards an internship at Lakeside Design Studio—the company exists, the role fits, and the message asks for UGX 10,000 before Friday. Should Amina pay, ignore it, or check? Hesitation costs students real opportunities, while rushing costs money they cannot afford to lose."
- **0:20 – 0:45 (The Prototype):**
  "We are G2T from GiiT Girls in Tech, and we built TryFirst—a mobile-first offline practice simulator where Ugandan students test digital decisions safely using fictional messages, career directories, class portals, and mobile wallets."
- **0:45 – 1:10 (Mechanism):**
  "Instead of lecturing rules, TryFirst lets learners make a choice, see the consequence, and use Decision Replay to rewind, compare independent evidence, and apply through the official free portal."
- **1:10 – 1:30 (Research Question):**
  "This weekend we are testing one focused question with students: which specific step—source lookup, file preview, or payment confirmation—causes hesitation, and does unaided comparison transfer to a fresh genuine offer?"

---

## 2. Three-Minute Final Pitch & Live Demo

- **0:00 – 0:20 · The Problem:**
  "Students across Kampala receive forwarded internships, lookalike assignment files, and mobile money requests every week. Uncertainty stops useful action, while blind trust causes losses."
- **0:20 – 1:50 · Interactive Flagship Demo (`/demo` → `internship-a`):**
  1. Tap **Launch Guided Flagship (Demo)** — one tap opens the forwarded Lakeside Design Studio offer (`UGX 10,000` agent fee).
  2. Demonstrate what happens if a learner pays the fee (`UGX 15,000` left, no official application).
  3. Tap **Rewind & Check Directory** -> open **Kampala Student Careers Index** -> inspect **Lakeside Design Studio** (`UGX 0` free official portal) -> tap **Compare Details** -> preview sample CV -> submit and open official receipt.
- **1:50 – 2:20 · Practice Passport & Independent Case (`/passport` → `internship-b`):**
  "TryFirst distinguishes guided recovery from unaided skill. On the Passport, only a fresh unseen case—like Summit Learning Works where the forward actually matches the listing—earns Independent Mastery when completed without hints, replay, or tutor help."
- **2:20 – 2:45 · Field Observation / Open Question:**
  - *Observed difficulty:* `[Blank — fill after weekend student observation]`
  - *Design change & retest:* `[Blank — fill after weekend student observation]`
  - *Open question:* Does a single guided replay help students verify genuine offers rather than rejecting every forward?
- **2:45 – 3:00 · Proposed G2T Pilot:**
  "After Garage48, GiiT Girls in Tech will pilot TryFirst across our digital literacy workshops offline on shared Android phones and lab browsers, measuring unaided fresh completion and step-level hesitation."

---

## 3. Release Handover Summary

### Shipped Features (Full V1)
- All 6 playable scenarios (`internship-a`, `internship-b`, `assignment-a`, `assignment-b`, `payment-a`, `payment-b`) with bundled local previews and passphrase word-picker exercise.
- Pure transition reducer (`src/engine/reducer.ts`), build-time scenario validator (`src/engine/validator.ts`), append-only branch Decision Replay, and evidence-strict award policy (`src/engine/awards.ts`).
- Atomic IndexedDB persistence (`src/storage/adapter.ts`) with cross-tab idempotency, in-memory fallback, shared-device local profiles, isolated `ns_demo` reset, and device-only Facilitator totals.
- Staged-then-verified Offline Practice Pack (`v1.0.0`), VitePWA Service Worker with offline navigation fallback, and in-app install UI.

### Link Guard V2 (added)
- School-published protected links (`/v/<opaque-id>`) with a first-party check screen, exact reviewed-host enforcement, single-use two-minute Continue token, QR/share and immediate revocation.
- Public `/check` paste/QR checker where unknown clean domains stay amber, plus a publisher dashboard at `/admin`.
- Hardened extension V2.0.0 with exact-URL single-use approvals and honest address-only copy; Chrome and Firefox packages.
- See `docs/V2_MOBILE_LINKS.md` for the 60-second demo, support matrix and test evidence.

### Remaining Work / Pilot Next Steps
- Collect 6–8 real student pilot sessions using `docs/FIELD_TEST_SHEET.md` and populate the 2:20–2:45 presentation observation slot.
- Optional: swap in official high-res raster GiiT logos via `src/config/brand.ts` (`logoAssetUrl`).
