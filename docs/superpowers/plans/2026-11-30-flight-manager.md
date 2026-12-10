> Historical plan, superseded by supabase/README.md: full flight records must be owner-only; public reads use aggregates.

# Flight manager implementation plan

Goal: Public AirTrail dashboard with authenticated, owner-only flight creation and editing across devices.

Architecture: Existing static dashboard remains on GitHub Pages. Supabase Auth manages sessions; PostgreSQL RLS allows public reads and writes only for UID f6b50ef8-ae81-4d9d-a9a3-516dedb4256f. No secret keys in the app. SQL setup is executed by the project owner.

Agreed design: Dashboard and Manage flights tabs; email/password login; date, origin/destination, local departure/arrival with explicit UTC offsets, trip, distance, duration and price. Unknown prices remain null, zero is a recorded cost. JSON export. No delete or public registration UI.

Alternatives: Browser-only storage does not sync devices. GitHub write integration requires a backend and deployments for data edits. Supabase is the selected shared data store.

Tasks:
- [ ] Add flight form validation with Node tests: invalid dates, midnight/timezone arithmetic, unknown/zero prices, existing-field preservation.
- [ ] Add owner-restricted SQL schema and idempotent seed from current JSON. Add SQL permission tests for anonymous, non-owner and owner roles.
- [ ] Add responsive management UI, login/logout, insert/edit, export and conflict protection. Refresh dashboard from Supabase with visible fallback on errors.
- [ ] Verify tests and integration, deliver setup SQL and instructions. Verify remote permissions after owner executes setup; publish when ready.

Review focus: untrusted strings in public HTML; unauthenticated writes; partial outages and failed saves; stale edits; incomplete time/price data.
