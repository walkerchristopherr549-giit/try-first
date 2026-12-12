# TryFirst by G2T | Product requirements
**Version 1.0 · Hackathon build · 5 December 2026**  
**Product owner:** G2T, the female-led GiiT Girls in Tech initiative of the Genius Institute of Information Technology.  
**Product promise:** Practise here. Go online with confidence.

## 1. The decision we want to teach

A classmate forwards an internship. The employer exists, the role sounds right, and the message asks for UGX 10,000. Can a student discover which details to trust and still apply for the genuine opportunity?

TryFirst is a mobile web practice environment for Ugandan university and tertiary students. Learners use fictional messages, portals, files, and money to make decisions, see consequences, and try again. The starting hypothesis is that uncertainty about sources, forms, attachments, and payments can stop students from completing useful tasks. The team will investigate which steps cause hesitation and why.

The kood/Garage48 Empowering Women Uganda Hackathon runs on 11–13 December 2026 at the National ICT Innovation Hub in Kampala. TryFirst addresses challenge 4 on digital confidence and trustworthy information. G2T’s CS and IT university students lead research, engineering, and presentation. The opening pitch lasts 90 seconds and the final pitch and demo share three minutes. After the event, GiiT can pilot the same missions in digital literacy classes.

Event brief: https://garage48.org/events/empoweringwomenuganda

## 2. Users and intended outcomes

| User | Job to be done | Observable outcome |
|---|---|---|
| First-time learner using a phone | Decide whether and how to act on a forwarded offer | Independently find the source, compare details, apply via the verified route, and locate the receipt |
| Returning learner on a shared device | Practise an unfamiliar digital task and review improvement | Resume the correct attempt and see evidence from their own work |
| G2T tutor | Run a session with intermittent connectivity | Download and verify a pack, mark help given, and review anonymous device-level totals |
| Judge or presenter | Experience the learning mechanism within the pitch slot | Make a choice, replay it, inspect evidence and see the next independent task |

## 3. Scope and priorities

**Hackathon critical path (P0).** Deliver the internship guided and independent cases, evidence-aware feedback, replay, optional confidence checks, passport, local profile isolation, offline pack, and a resettable demo. These must work together before expanding content.

**Full V1 (P1).** Add guided and independent cases for assignments and payments, the password exercise, assisted mode, facilitator summary, field guide and presenter scripts. All six cases and the facilitator workflow are required to call the full V1 complete. If the weekend ends earlier, identify the delivered subset in the demo and handover.

**Optional extension.** An existing AI service can rephrase a curated hint. Authored coaching covers every step offline. Real recruitment, payments, credential collection, central learner accounts and cross-school reporting are outside this release.

## 4. Mission contracts

| Mission | Guided encounter | Fresh independent encounter | Completion evidence |
|---|---|---|---|
| Internship | A forwarded advert adds a fee to a real fictional vacancy. The careers directory gives the official free route. | A different employer’s forwarded details agree with its listing. The learner must decide whether to proceed. | Source inspected, details compared, listed route used, sample CV reviewed and submitted, receipt located |
| Assignment | A similarly named draft file is easy to attach. The learner inspects the deadline, previews the file, replaces it, and distinguishes saved from submitted. | A different class, deadline and set of sample files require a fresh selection. | Correct course, assignment and final file, followed by opening the submitted receipt |
| Payment | Review a fictional UGX transfer with a mismatched recipient or amount. Pause, correct and confirm. | A different, correct payment is ready to review and send. | Correct recipient, amount and fee reviewed, single simulated debit and receipt inspected |

Include a practice passphrase exercise in the guided class portal. Use supplied fictional words and accounts. Explain the consequence of password reuse without asking for a personal password. In the wallet, distinguish the simulator’s rewind control from real transfer behaviour.

## 5. Functional acceptance

| ID | Requirement | Release check |
|---|---|---|
| F01 | One-tap entry | A guest reaches an actionable internship decision from Home without registering. |
| F02 | Evidence and outcomes | Choosing the correct destination alone earns route-selection feedback. Source-verification feedback also requires observed comparison actions. |
| F03 | Decision Replay | Return to a selected decision, restore its state, try another branch, and retain the original attempt history. |
| F04 | Confidence Check | Learners may skip either rating. Self-reported confidence never determines a skill award. |
| F05 | Practice Passport | Show which skill was observed, assistance used and one next exercise. Independent credit requires an unseen case completed without hints, replay, or facilitator help. |
| F06 | Offline Practice Pack | Display size and version. Declare availability only after successful storage. Fully reload offline and complete a mission including its receipt. |
| F07 | Shared devices | Local nicknames keep attempts separate. Resume after refresh, switch learners and erase one profile without affecting others. Nicknames organise records on a shared device and provide no authentication. |
| F08 | Facilitator and demo modes | Tutor sees device-only anonymous results, including assisted runs and missed steps. Resetting or completing the demo has no effect on learner records or totals. |
| F09 | Safe practice | Keep practice labels visible and all scenario interactions local. Supply every file, identity and payment detail the mission needs. |
| F10 | Complete V1 | All six cases are playable to a terminal outcome. Every visible mission card opens working content. |

## 6. Experience and accessibility

Use GiiT’s supplied brand assets and colour tokens. Present TryFirst as the product with “by G2T · GiiT Girls in Tech” as endorsement. Use electric blue for actions, cyan and pink for accents, and dark navy text on light surfaces. When assets are unavailable, provide a replaceable text wordmark. Test at 360 px and on a classroom projector. Allow switching between evidence sources on mobile without losing position. Display them side by side on wider screens. Use keyboard-accessible controls, visible focus, text labels for states, reduced motion, and plain English.

## 7. Learning evidence and pilot

Invite an initial convenience sample of up to eight students from mixed courses if available. Begin with a recent real experience, then observe the fictional task without instruction. Ask where they hesitated, which evidence they used, and what made them proceed. Use anonymous notes with permission. Record one observed difficulty, the design change it prompted, and what happened on retest.

| Measure | How to calculate or interpret it |
|---|---|
| Independent completion | Count successful first fresh, unaided runs divided by started first fresh runs. Report the counts and unfinished runs alongside the proportion. |
| Transfer of verification skill | Count learners who compare sources and complete the genuine second opportunity. Track learners who stop despite matching evidence so tutors can investigate. |
| Confidence change | Compare the same learner’s optional pre/post responses. Report paired counts separately from performance. |
| Usability | Record step-level hesitation, requests for help and task completion. A pause alone does not establish fear or lack of skill. |

All figures above describe planned measurements. Enter pilot results and participant quotations only after observation. A small pilot supports design decisions and cannot establish national prevalence or lasting improvement.

## 8. Delivery and decision gates

| Stage | G2T responsibility | Exit evidence |
|---|---|---|
| Friday opening | Research lead defines the user decision. Content lead checks both fictional listings. Engineering lead agrees the end-to-end state model. | 90-second pitch, two consistent cases and one testable assumption |
| Saturday build and test | Frontend and data leads complete the flagship flow. Tutor observes usability. Team verifies offline and replay on a real phone where available. | Working P0 path and a documented observation or open question |
| Sunday rehearsal | Extend and verify P1, freeze the demo pack, rehearse with a timer and record build limitations. | Three-minute demo, independent-case test, reproducible offline reset and an honest scope statement |

Main delivery risks are accidental credit for guessing, offline assets missing after reload, repeated wallet debits, and mistaking seeded data for learner outcomes. Release requires the corresponding regression checks in the build brief. The product owner signs off the scope demonstrated and records any unfinished requirements.
