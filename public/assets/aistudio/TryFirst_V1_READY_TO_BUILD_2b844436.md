# Build TryFirst V1 by G2T

## Assignment

Implement, run and verify a mobile-first progressive web app for Ugandan students practising digital decisions. This is GiiT Girls in Tech’s 48-hour Garage48 Empowering Women Uganda hackathon project for the digital confidence challenge, 11–13 December 2026. The building team consists of female-led university CS and IT students. Optimise for one compelling learner journey and a repeatable three-minute live demo. Use this file as the implementation brief. The companion TryFirst_V1_PRD.md defines product intent and acceptance IDs F01–F10.

Inspect the repository first, respect its tooling and reuse suitable components. If starting empty, use Vite, React, TypeScript, IndexedDB, a versioned service worker, Vitest and Playwright. Commit the dependency lockfile. Document supported Node version, install/build/preview commands and any browser limitations. Serve the production preview on localhost or HTTPS for service-worker verification. No paid dependency, sign-in, API key, or backend is needed for any core flow.

## Build order

1. **Deliver one vertical slice.** Home → fictional internship message → independent directory lookup → comparison → application → sample document preview → receipt → feedback. Make the genuine independent variant work through the same engine.
2. **Complete the learning loop.** Add local persistence, confidence prompts, authored hints, Decision Replay, fresh-case selection and Passport. Prove the award rules below with tests.
3. **Prove the demo on the device.** Package both flagship cases offline, isolate demo records, implement reset, test a cold offline reload, and time the guided demo.
4. **Finish V1 coverage.** Add both assignment cases, the password exercise, both payment cases, profile management and facilitator totals. Add all missions to the versioned download pack.
5. **Handover.** Run acceptance tests, document observed failures and fixes, provide presenter scripts and a field-test sheet. A P0-only build is a hackathon subset. Full V1 requires all six cases.

## UI, branding and routes

| Route or view | Required interactions |
|---|---|
| Home | Start flagship as guest with one action. Resume active attempt, select learner or open demo. Show mission duration estimates and actual offline status. |
| Mission workspace | Keep a visible “Practice simulation” label. Use a phone-sized message, directory, application, portal or wallet with real interactive controls. Keep investigated sources reachable. |
| Replay and results | Show observed decisions, direct consequences, rewind points, skill evidence and fresh-case availability. Distinguish aided recovery from unaided success. |
| Passport | List earned skills, evidence, support used and one next action. Include an accessible print layout. |
| Practice packs and profiles | Download/retry with size, version and progress. Switch local nickname, resume guest, erase profile with confirmation. |
| Facilitator | Launch an assisted attempt and view anonymous totals for this device only. Start with empty results. |
| Demo | Separate namespace, quick reset, guided flagship and preview of fresh challenge. Reset restores scenario seed without touching learner data. |

Load supplied GiiT logos and brand tokens through one config. Use a text wordmark if assets are absent. Keep GiiT electric blue, cyan and neon pink as accents with readable contrast; use dark navy for text. Design for 360 px width, keyboard users, reduced motion and projection. On phones retain source tabs and scroll position. On wide screens display message and source together. Never require actual passwords, payment details, personal uploads or external links in simulations.

## Seed the six cases

All people and services below are fictional. Write original screens and text. Store CVs and assignments as bundled mock file objects with local previews. A correct case should still require meaningful inspection.

| Case ID | Fixture and decision | Expected evidence |
|---|---|---|
| internship-a | A classmate forwards a Lakeside Design Studio internship and adds UGX 10,000. The independent directory lists the same role with free application. Simulate a fee request or a fictional debit if the learner confirms. | Find employer through directory, compare fee and route, preview sample CV, submit via careers portal, open receipt. |
| internship-b | Summit Learning Works offers an assistant role. Deadline and route in the forward match the listing. Vary layout and wording. | Verify and apply successfully despite the absence of a warning sign. |
| assignment-a | ICT Foundations requests a final project outline. Supply outline-draft and outline-final. Include draft save, attachment preview, removal, submission and receipt. | Select correct class and final file, submit and view confirmation. Use a separate practice-word picker to explain password reuse. |
| assignment-b | Community Data requests a fieldwork summary. Supply similar filenames and different due date. | Independently choose the matching file by preview and find its receipt. |
| payment-a | Task specifies Amina K., UGX 12,000; initial selection shows a different recipient. Balance UGX 50,000, fee UGX 500. | Review mismatch, edit, confirm intended recipient and amount, view receipt showing UGX 37,500 remaining. |
| payment-b | Different recipient, correct prefilled amount UGX 8,000, fee UGX 300, opening balance UGX 20,000. | Review and complete correct transfer. Expected balance UGX 11,700. |

Provide success, wrong-choice, pause, insufficient-evidence and retry paths where meaningful. Never mark a learner wrong for inspecting additional evidence. Pausing is a valid intermediate state. Cancelling an incorrect transfer earns recognition for the check; full mission completion requires finishing the intended transaction.

## Data and behaviour contracts

Organise code by scenario content, pure state transitions, persistence, UI and offline pack management. Validate scenario files at build time. Reject duplicate step IDs, broken transitions, missing receipts, missing assets and cases with unreachable success states.

| Record | Minimum fields |
|---|---|
| Scenario | ID, version, mission family, guided/independent variant, fixtures, step IDs, permitted actions and next states, evidence conditions, hints, assets |
| Profile | Local ID, optional nickname, created time. Use generated identifiers throughout storage. |
| Attempt | ID, profile or demo namespace, scenario ID/version, mode, current branch and step, start/end time, assisted flags, optional pre/post confidence |
| Action | Stable event ID, attempt, branch, step, action type, fictional object reference, sequence number |
| Receipt | Stable operation ID, attempt and branch, fictional payload, resulting state |
| Pack | Version, required asset manifest, verified cache name, byte count and status |

Implement a pure transition function: current state + allowed action → next state + evidence events. Reject invalid actions. In one IndexedDB transaction persist the event, updated attempt and receipt when applicable. Use a unique operation key per logical submission or transfer and return the existing receipt on duplicate confirmation. Two open tabs must not debit the same branch twice. Pin resumable attempts to their scenario version or offer an explicit restart if the version is unavailable.

**Replay.** Keep append-only history. Fork from the selected decision’s prior snapshot, restore the fictional balance and attachments there, and mark the attempt as replayed. Receipts on abandoned branches remain historical. Calculate the visible balance from the active branch. Preserve assistance flags across branches. A restored receipt must survive refresh.

**Award rule.** Mark independent mastery only when a learner first encounters an independent case, completes its evidence checklist and uses no hints, replay or facilitator assistance. Merely displaying the independent preview in demo mode must not consume the learner’s fresh case. Snapshot freshness at attempt creation. Resuming the same attempt preserves it. A previously opened independent case becomes practice on restart. If no unseen case remains, offer continued practice with clear wording. Aggregate awards from the successful branch only. If an action is missing from the evidence log, describe only the actions actually observed.

**Copy examples.** After a correct guess: “You opened the official application route. Next time, check the careers listing to see why the route matches.” After evidence-backed comparison: “You found the role on the employer’s listing and spotted the added fee.” Before and after the task offer “Not sure yet / Somewhat sure / Very sure / Skip.” Confidence affects feedback only.

**Coach.** Write three hints for each decision: a guiding question, a pointer to evidence, and an explanation. Offline authored hints are the default. Optional AI, only after core acceptance, may rephrase approved text through an existing server adapter. Pass scenario ID, step ID and approved hint only. Bound latency, validate responses and fall back to authored copy. Never let model output trigger transitions or awards.

## Offline, privacy and recoverability

Cache the app shell, fonts or system fallbacks, icons, scenario definitions and local previews. Build each new pack in a staging cache and verify every required response and manifest version before promoting it. A partial or failed download must leave any prior usable pack intact. Show retry instructions on quota or network failure. Cache navigation fallback routes for a full offline reload. Disable network at the browser context level during verification. When local progress cannot be saved, keep the session playable in memory and show a clear message. Expose demo seed fixtures only in demo or explicitly fictional practice inputs. Scope every query and delete to the selected local profile or demo namespace. Compute facilitator counts from learner attempts only, distinguish started from completed, and count a replayed branch as part of its existing attempt.

## Acceptance and verification

Use real UI navigation for end-to-end tests. Unit-test the reducer, evidence conditions, branch restoration and award policy. Use a production build for offline testing. Record command, result, tested device or browser and known limits in the handover.

| Test | Passing result |
|---|---|
| F01/F09 · Entry | At 360 px, one tap opens the decision as a guest. All practice forms work from bundled materials. Keyboard focus is visible. |
| F02/F05 · Paired opportunities | A guess alone cannot earn source verification. A genuine verified second offer can earn independent credit. Hint, replay or tutor assistance prevents the award. |
| F03 · Replay | From the fee consequence, rewind, verify, apply and view receipt. Original branch remains in history. |
| F04 · Confidence | Skip, change or omit either rating. No award or balance changes as a result. |
| F06 · Offline | Download, close app, disable network and reopen a deep link in the same browser. Finish a mission and inspect receipt. A failed update preserves the old pack. |
| F07/F08 · Isolation | Switch between two local learners; refresh, erase one and reset demo. Other learner and aggregate results stay correct. |
| F10 · Six playable cases | Start and finish all six fixtures. Save-as-draft alone never issues an assignment receipt. Incorrect recipients can be corrected. |
| Concurrent and repeated actions | Double tap, refresh, and two tabs confirming the same operation produce one active receipt and one debit. |
| Demo rehearsal | On a phone and laptop, complete the guided pitch path within the allocated 90-second interaction window. Confirm all demo-only data is excluded from totals. |

Provide repeatable scripts such as npm run dev, npm run typecheck, npm test, npm run build, npm run preview and npm run test:e2e, or document the repository’s equivalents. Test the actual commands printed in the README.

## Research and presenter handover

Deliver a README covering setup, offline verification, reset and how to author a case. Supply a field sheet with blank entries for anonymous participant code, task, observed action, assistance, hesitation, voluntary explanation, design change and retest. Ask “What would you do next?”, “What made you trust or question it?” and “Where did you feel stuck?” Obtain permission before recording notes. Avoid collecting actual messages, CVs or personal account details.

Write two timed scripts. The 90-second opening introduces the student, decision, prototype and research question. Divide the three-minute final into 20 seconds on the problem, 90 on the interactive flagship, 30 on the Passport and independent case, 25 on a real observation or open question, and 15 on a proposed G2T pilot. Keep uncollected findings blank. Conclude handover with shipped features, executed checks and remaining work.
