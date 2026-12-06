# Weekly newsletter administration

## Before deploying

1. Coordinate replacement of the exposed calendar credentials using the cutover procedure below.
2. In the Netlify project's environment variables, set `NEWSLETTER_ADMIN_PASSWORD` to a unique, password-manager-generated secret of at least 20 characters, scoped to Functions and the appropriate deploy context. Keep the value out of Git, terminal history, and chat. Replacing this secret and applying the new environment invalidates existing sessions. Keep the existing Kit settings.
3. Using Node 22, run `npm ci`, `npm test`, and `npm run build`. Tests start a temporary local Blobs emulator. Netlify must run the build command and publish **dist**. Never manually upload the repository root. Obtain approval before pushing a deployment-triggering branch or deploying.
4. On the approved deployment, verify the homepage and calendar, login/logout, photo upload and Kit preview. Check that the old snapshot, function source and repository paths return 404 on the public domain. Netlify Blobs uses the existing site account and usage allowance. The change does not configure billing. Monitor usage in the site's Netlify dashboard.

## Calendar credential cutover

1. Confirm with Where’s The Gig whether a replacement feed URL can overlap the existing one and whether booking-detail links require separate reissue. Request issuance without revocation only if the provider confirms overlap. If issuance immediately invalidates the live feed, agree on a short maintenance window and obtain explicit rotation approval first.
2. For overlap, keep production on its existing feed while validating the replacement in an approved, access-controlled preview using the corrected build and a preview-scoped Functions value for `WTG_ICAL_URL`. Enter the value directly in Netlify. Compare upcoming public venues, local dates and times against the booking calendar. An empty week can be valid. Confirm a known upcoming event when possible.
3. Once approved, publish the corrected build with the verified production-scoped replacement. If the replacement is delayed, the corrected build can be approved and published with the existing variable first to close the file exposure. Check the homepage schedule, public calendar JSON and authenticated newsletter. Verify that the raw snapshot and server-source paths return 404. If the new feed fails during overlap, temporarily restore the still-valid previous environment value and reapply the **corrected** build while investigating. Avoid rolling back to a deploy that publishes repository files.
4. Once the replacement works in production, obtain explicit approval to invalidate the old feed credential and exposed individual booking-detail credentials with Where’s The Gig. Verify invalidation privately without logging URLs or response bodies. Old deploys, caches and Git history can retain the old links and personnel details. Review old deploy access and historical copies separately.
5. If overlap is unavailable, prepare the corrected build and Netlify settings in advance. Coordinate issuance, immediate environment update, approved deployment and calendar checks together during the agreed window. An invalidated credential cannot serve as a rollback; arrange provider support for reissue if validation fails.

## Preparing an issue

Open `/email-admin.html` over HTTPS and sign in. Sessions last up to seven days. Review remaining performances through Sunday in New York time. Explicitly private bookings and the two known private venues start unchecked. Ambiguous or missing classifications also start unchecked. Use the checkboxes to override individual decisions and the companion option to include or omit the performer link. Performance choices are saved for that week in the current browser.

Weekly rotation selects from enabled photos. Choose a photograph manually, select no photograph, or adjust brightness. Photo Manager accepts JPEG, PNG, and WebP files. Uploads are resized, converted to JPEG and re-encoded into three muted versions. Removing a photograph takes it out of the library. Existing gallery files and image URLs in previously copied emails stay available. The production library and selection persist in Netlify Blobs across deployments. A deploy preview has its own library.

Review the preview, copy the subject, then click **Copy HTML Code** and paste into the HTML block in Kit's **DeanoUno Weekly Newsletter** template. The copied fragment contains only the schedule. A client that blocks background images displays charcoal behind the schedule. Check Kit's email preview before sending manually.
