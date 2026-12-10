# AirTrail data privacy

The complete records live in `public.airtrail_flights`. RLS permits SELECT, INSERT and UPDATE only for the configured owner. Anonymous users cannot query that table; other authenticated users see no rows. Delete is not granted.

`public.airtrail_summary` contains only aggregate route/year/category counts, distance and duration totals, longest duration and trip counts. It contains no exact dates, flight IDs, names, notes, prices or timestamps. API roles can read but cannot write this summary. An internal trigger in the non-exposed `airtrail_private` schema rebuilds it after changes. Its function is not callable by API users.

## Deployment

- Existing database: apply `privacy.sql` with the Supabase migration tool.
- New database: run `setup.sql` (schema only; no personal seed data).
- Run `verify-permissions.sql`. It tests anonymous, non-owner and owner access, including summary refresh, inside a rolled-back transaction.
- Deploy the new frontend only after the migration and permission checks pass.
- Never commit flight exports, SQL data dumps or personal spreadsheets. Local recovery files belong outside the served website directory.

The frontend starts empty, loads public aggregates for visitors and full records only for the owner. Authentication sessions and private records stay in memory; reload requires signing in again. Sign-out clears forms, tables, totals and in-flight responses before loading public aggregates. API fetches use no-store. The service worker caches only the offline notice and logo, and deletes obsolete AirTrail caches.

Removing data from the latest commit does not erase Git history, existing clones, old browser caches or previously downloaded copies. History cleanup and deployment verification are separate release steps.
