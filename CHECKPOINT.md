# Newsletter upgrade checkpoint · December 1, 2026

**State:** Implementation and local testing finished. Changes are on the local `newsletter-security` branch at base `d420994`. The interrupted commit did not complete. Only the removal of `feed.ics` from Git tracking is staged. The snapshot remains on disk and is ignored. Nothing was pushed or deployed. No emails were sent or Kit records modified.

**Completed**

- Netlify builds a dedicated `dist/` containing the public pages and assets. Calendar snapshots, server code and repository metadata are excluded. Calendar functions use `WTG_ICAL_URL`. Public responses omit booking links, raw descriptions and personnel details. Homepage venue/address rendering escapes calendar text. Signup errors omit upstream response details.
- The newsletter admin uses a server-side password, rate-limited login, seven-day secure HttpOnly sessions and logout. Netlify Blobs persists sessions, photo settings and uploads. Eight initial photos rotate weekly, with manual selection, photo-free mode and three brightness levels. Photo Manager supports optimized uploads, thumbnails, rotation toggles and removal.
- The admin shows remaining performances through Sunday in New York time. Private and known assisted-living engagements start excluded. Uncertain classifications require manual inclusion. Per-week performance overrides persist in the current browser. The preview updates immediately. Raw HTML, formatted email, plain text and subject copying are available. The exported schedule uses muted photography and a charcoal fallback inside the existing Kit template.

**Verification already completed:** All 12 regression tests passed, including Netlify’s local Blobs emulator, session revocation, photo persistence, private-event filtering, Eastern week boundaries and mocked Kit signup. All six functions bundled. Live feed retrieval classified 37 upcoming shows as 28 public, two private and seven for review. Chrome checks at 375px and 1200px used fixture endpoints. Clipboard readback matched the generated HTML. Hosted authentication, production access restrictions and rendering in the actual Kit template still need verification after deployment approval.

**Security and next steps**

1. The current production site still exposes the old snapshot and server source. Ask Where’s The Gig to revoke both the exposed feed credential and individual booking-detail links. Put the replacement HTTPS feed URL directly in Netlify’s `WTG_ICAL_URL`. Old Git history, deploy permalinks and caches may retain copies. Review access to old Netlify deploys.
2. Set `NEWSLETTER_ADMIN_PASSWORD` directly in Netlify’s Functions environment to a unique password-manager-generated secret of at least 20 characters. Do not put either credential in Git or chat.
3. When work resumes, review `git status --short` and `git diff -- index.html`. Stage only the newsletter/security changes. Use `git add -p index.html` for calendar output escaping and removal of the dynamic logo URL. Leave pre-existing homepage layout edits, Finder metadata, the piano image and `index-before overlay.html` outside the commit. Keep the staged snapshot removal. Review the staged file list before committing locally.
4. Obtain explicit approval before pushing or deploying. Use Node 22, the configured build command and publish directory `dist`. After an approved deploy, verify the old sensitive paths return 404, the homepage calendar works, and an authenticated upload survives logout/login. Paste **Copy HTML Code** into the existing Kit template’s HTML block and check its preview. See `NEWSLETTER.md` for operating instructions.

## December 6 resumption

Verified the interrupted commit state and preserved the unrelated working-tree edits. NEWSLETTER.md now describes overlapping credential cutover, verification, rollback and the maintenance-window alternative. The December 1 staging instructions above describe the pre-resumption state. Production cutover, credential revocation and hosted verification still require operator action and approval.
