# TryFirst Link Guard — privacy notice

**Applies to:** the TryFirst web app, the protected-link check screens
(`/v/...`), the public link checker (`/check`), the school publisher dashboard
(`/admin`) and the TryFirst Link Guard browser extension (V2.0.0).

**Short version:** TryFirst checks the address text of a link. It does not open
the destination before you tap Continue, does not read the destination page,
and does not ask students to create an account. It does not sell or share
student data.

---

## 1. What TryFirst checks

- The **address** you paste, scan or open: scheme, host, path and query are
  inspected locally with a deterministic, reviewed rule set.
- For a **protected school link**, the server checks the opaque link ID, the
  link's expiry/revocation state, and whether the stored destination still
  matches the exact host reviewed for that school.
- HTTPS is checked as one signal. It is never used alone to call a link safe.
- A clean domain that is not in the reviewed directory is shown as
  **uncertain**, not green.

## 2. What TryFirst does not do

- It does not open the destination before a green result and an explicit
  **Continue**.
- It does not read the destination page, forms, fees, scripts, cookies or
  trackers.
- It does not inspect other apps, SMS, WhatsApp, email or phone-wide activity.
  Only links pasted or scanned into TryFirst, protected links, and links
  intercepted by the optional browser extension are checked.
- It does not decide safety with AI. Verdicts come from the deterministic rule
  set. AI is only an optional legacy company-contact lookup in the extension,
  and it receives only a hostname when configured.
- It does not ask students to register, sign in or compare addresses manually.

## 3. What is stored

### In the browser

- The checker itself does not need an account and does not upload pasted links
  to a database. The check runs in the page against the reviewed directory.
- A QR screenshot is decoded on the device with the browser's QR API or a
  bundled local decoder. The image is never uploaded, stored or added to a
  report.
- The optional extension stores local counters and a short list of recent
  blocked hosts, plus 90-second single-use approvals in per-tab session storage.
  It does not store full destination URLs in that list.
- The V1 practice app stores learner progress in IndexedDB on the device, as
  described in the main README. Demo and learner data are kept in separate
  namespaces.

### On the TryFirst server

- A publisher-created protected link stores: the opaque ID, the destination
  URL, the reviewed institution ID, purpose, creator display name, creation
  time, expiry time, and revocation metadata if revoked.
- The runtime store is `data/protected-links.json` by default and is git-ignored.
  The server operator must protect and back it up.
- Admin sessions are held in memory and reset on restart. The publisher key is
  configured on the server and is never sent to the browser.
- Continue tokens are held in memory for at most two minutes and are deleted
  when used.

## 4. Cookies and headers

- The publisher dashboard uses an HttpOnly, SameSite=Strict session cookie.
  There is no advertising or analytics cookie.
- Responses for `/api/*`, `/v/*`, `/check` and `/admin` are marked `no-store`.
- Pages send `Referrer-Policy: no-referrer`.
- Camera access is requested only after an explicit scan action and stops when
  you leave the scanner. Microphone access is not used by Link Guard.

## 5. AI and third-party services

- Link verdicts do **not** use an AI model.
- If a deployment owner configures `GEMINI_API_KEY`, the legacy extension
  company lookup may send the inspected **hostname** and a short company hint
  to Gemini with Google Search grounding. It does not send the path, query,
  fragment, continuation token, student identity or practice history.
- The extension downloads its package and updates through the browser's normal
  extension mechanism. No analytics SDK is included.

## 6. School staff

School publishers can see the links they published, including the stored
destination, who created them and who revoked them. They must use the dashboard
only for links students are expected to open, and must revoke links that are no
longer needed. Directory changes (which hosts are reviewed) cannot be made from
the dashboard; they require code review.

## 7. Retention and deletion

- Expired and revoked links remain in the store as a record until an operator
  removes them or restores a backup.
- Removing `data/protected-links.json` deletes all published links. Do this only
  with the server stopped and after taking a backup if the records are needed.
- Browser-side extension counts and recent-block entries can be cleared by
  removing the extension or clearing its storage.
- V1 learner progress can be reset from the app's profile controls; demo data
  can be reset from `/demo`.

## 8. Children and consent

TryFirst is designed for tertiary and older secondary students. It does not
require a student account. Schools remain responsible for their own consent,
retention and safeguarding policies when publishing links or running pilots.

## 9. Contact and changes

This notice describes the hackathon build in this repository. Before a real
pilot, the deploying organisation must add its contact details, retention
period, hosting location and incident process. Material changes to this notice
should be reviewed with the school and published before students use the
updated build.
