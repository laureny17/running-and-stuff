# running & stuff

A small, shared activity tracker for a group of friends — join a category (running, leetcode,
or something custom), log entries, and see how everyone's doing. Built as an installable
mobile-first PWA with a desktop view too.

## architecture

```
running-and-stuff/
  frontend/   react + vite + typescript (ui, PWA)
  backend/    fastify + typescript (api, auth verification, business logic)
  database/   postgres migrations + seed data
```

- **frontend** owns UI, client state, forms, charts, and device-local date/timezone detection.
  It never talks to the database directly — everything goes through the backend API.
- **backend** owns auth verification, authorization, validation, business logic, and all
  database access. Supabase Auth issues user identity; the backend verifies tokens and enforces
  the [activation gate](#activation) and ownership rules on every protected request.
- **database** is postgres, hosted on Supabase. Schema changes are made through version-controlled
  migrations, never through the Supabase dashboard.

Supabase is used for two things only: authentication (frontend, via the anon key) and hosting
the postgres database (backend, via a direct connection string). The frontend never queries
postgres directly and never sees the Supabase service role key.

## local development

Requires Node.js 20+ and Docker (for a local Postgres - see below; not needed if you point
straight at a Supabase project instead).

```bash
npm install
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env.local
cp database/.env.example database/.env
docker compose up -d   # local postgres, for dev/testing without a supabase project
npm run migrate
npm run dev
```

This starts the backend on `http://localhost:3001` and the frontend on `http://localhost:5173`.

The `.env.example` defaults already point at the docker-compose database
(`postgres://postgres:password@localhost:5434/postgres` - port 5434, not 5432, so it doesn't
collide with a Postgres you might already have installed locally). `docker-compose.yml` also
seeds a minimal stub of Supabase's `auth` schema (just enough of `auth.users` for the
migrations' foreign key and trigger to work) - point `DATABASE_URL` at a real Supabase project
instead (see below) once you need real authentication to work end to end.

### supabase project setup

1. Create a project at [supabase.com](https://supabase.com).
2. Project Settings → API: copy the project URL and the `anon` `public` key into
   `frontend/.env.local` (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`) and into `backend/.env`
   (`SUPABASE_URL`, `SUPABASE_ANON_KEY`).
3. Project Settings → Database → Connection string: copy the direct connection string (not the
   pooled one) into `database/.env` and `backend/.env` as `DATABASE_URL`. Use a role that can
   create tables and reference the `auth` schema (Supabase's default `postgres` role).
4. Run `npm run migrate`. This creates the schema and a trigger that provisions a `profiles` row
   the moment someone signs up (see [schema overview](#schema-overview)).
5. Email/password sign-up is enabled by default in Supabase Auth - no extra config needed for
   local development. Disable "confirm email" under Authentication → Providers → Email if you
   don't want to wire up email delivery while developing locally.

The backend never uses the Supabase **service role** key - it doesn't need it. It verifies user
access tokens via the public anon key (`supabase.auth.getUser(token)`) and does all actual data
access through its own direct Postgres connection, which bypasses RLS on its own terms rather
than through Supabase's PostgREST/RLS layer.

## database

Schema changes are plain SQL migrations under `database/migrations/`, applied by a small
custom runner (`database/src/migrate.ts`) rather than through the Supabase dashboard.

```bash
npm run migrate            # apply all pending migrations
npm run migrate:down       # revert the most recently applied migration
npm run migrate:status     # show applied vs. pending migrations
npm run migrate:create -- add_something   # scaffold a new NNNN_add_something.{up,down}.sql pair
```

`DATABASE_URL` (in `database/.env`) should point at a direct Postgres connection using a role
that can create tables and reference the `auth` schema (e.g. Supabase's default `postgres`
role) — not the pooled/PostgREST connection.

### schema overview

- **profiles** — one row per Supabase auth user (`profiles.id` references `auth.users.id`);
  holds `display_name` and the `activated` gate. No auth secrets live here.
- **categories** — a shared or personal tracker. `type` (`running` / `leetcode` / `generic`)
  selects specialized behavior; `key` is a stable slug (`running`, `leetcode`) for the built-in
  categories seeded by migration `0008`, so the frontend never hard-codes a category id.
  `visibility` (`global` / `private`) controls Explore listing and leaderboard visibility.
- **category_memberships** — explicit join records for global categories. Private categories
  don't use this table; access is just `categories.created_by = current user`.
- **entries** — the base row for every logged activity: `category_id`, `user_id`,
  `activity_date`, `created_at`/`updated_at`. Entries are independent events — multiple entries
  per category per day are expected and never collapsed into a daily row.
- **running_entries / leetcode_entries / generic_entries** — 1:1 extension tables keyed by
  `entry_id`, holding the category-specific fields (mileage; difficulty/number/name;
  number/duration/time/boolean value). This keeps `entries` stable as new category types are
  added later, and avoids forcing everything into an opaque JSON blob.

All app tables have row-level security enabled with no policies, as defense in depth (the app
never reads them through Supabase's PostgREST/RLS layer, only through the backend's direct
Postgres connection). A `handle_new_user` trigger on `auth.users` creates the matching
`profiles` row on signup, reading the display name out of the signup call's user metadata.

## scripts

Run from the repo root; each fans out to both workspaces.

```bash
npm run dev         # start backend + frontend in dev mode
npm run build        # production build of both workspaces
npm run lint         # lint both workspaces
npm run typecheck    # typecheck both workspaces
npm run test         # run backend and frontend tests
npm run format        # format the repo with prettier
npm run format:check # check formatting without writing
```

## testing

`npm run test` runs both workspaces' vitest suites. Most backend tests are pure unit tests
(domain logic with stubbed dependencies, HTTP-layer tests via `app.inject` with an injected fake
db) and always run. Domain tests that need real relational queries (joins, constraints) run as
integration tests against an actual migrated Postgres instead of a mock - see
`backend/src/domain/categories.test.ts` and the `backend/src/test/testDb.ts` helpers. They
auto-skip with a console warning if `docker compose up -d && npm run migrate` hasn't been run,
so `npm test` still passes cleanly without Docker; run those two commands first to get full
coverage locally.

Backend test _files_ run serially (`fileParallelism: false` in `vitest.config.ts`), not in
parallel. The running/leetcode/dashboard integration tests all exercise the same seeded
`running`/`leetcode` categories (there's only one of each, by design), so concurrent files
inserting/counting against those shared rows raced each other and produced flaky counts before
this was set - simpler to serialize than to make every test defensively re-scope its assertions
to exact entry ids.

## environment variables

Each workspace has its own `.env.example` documenting what it needs. As a rule:

- anything prefixed `VITE_` is bundled into the frontend build and is safe to expose in the
  browser (e.g. the Supabase URL and anon key).
- `backend/.env`'s `DATABASE_URL` is the one real secret in this app (it's a full Postgres
  connection string) and is never sent to the frontend.

## authentication

The frontend talks to Supabase Auth directly (`@supabase/supabase-js`) for sign-up, sign-in,
sign-out, and session/token refresh - the backend is never in that loop. Every backend request
that needs a user instead sends the current session's access token as `Authorization: Bearer
<token>`; the backend verifies it against Supabase (`auth.getUser`) and looks up the matching
`profiles` row itself. See `backend/src/domain/auth.ts` for the (unit-tested) gate logic and
`backend/src/plugins/auth.ts` for how it's wired into routes as `app.authenticate` /
`app.requireActivated` preHandlers.

## application shell

Desktop and mobile intentionally use different navigation (`frontend/src/app-shell/`), toggled
purely by a `768px` CSS media query rather than JS viewport detection - both are always in the
DOM, so there's no layout flash or hydration mismatch:

- **desktop** (`DesktopNav.tsx`) is a single top bar: running/leetcode always present, then any
  custom categories the user has joined or created, in creation order. When they don't all fit,
  the ones that don't collapse into a "more..." dropdown instead of wrapping or scrolling. The
  fitting decision (`computeVisibleCount` in `useOverflowNav.ts`) is a pure function unit-tested
  against plain width numbers, since jsdom can't compute real layout - a real browser check
  during development caught it originally ignoring the flex `gap` between items, which let the
  last visible item silently clip against the container edge instead of collapsing into "more".
- **mobile** (`MobileHeader.tsx` + `MobileMenu.tsx`) is a persistent icon header (home/running/
  leetcode, profile, hamburger) with a full-screen menu sheet for explore/custom categories/
  settings/logout - deliberately not the desktop nav squeezed down.

Explore (`features/explore/`) lists global categories with join/leave; Settings
(`features/settings/`) covers the display name and logout. Running, LeetCode, and custom
category pages are placeholders here - their real trackers land in later PRs - but already
resolve real category data (`GET /categories/:id`) so the page for a category you've created
shows its actual name today.

## running

Running is a built-in specialized category (`domain/running.ts`, `routes/running.ts`) - it
doesn't go through the generic entry system, but shares `assertCategoryReadableBy` /
`assertCategoryWritableBy` with it. Routes live at `/categories/:id/running-entries` (CRUD +
feed) and `/categories/:id/running/{rankings,stats,graph}`.

- **rankings** default to run count (`?metric=runs`, or `miles`); both totals come from one
  aggregate query per request, sorted in JS by the requested metric - so "total miles" can never
  drift between the rankings view and anywhere else that needs it.
- **the graph** (`/running/graph?metric=&view=&range=`) zero-fills every day in the selected
  range for every activated user who has ever logged a run in the category (not just users
  active within that specific window - someone quiet for the last 7 days still shows a flat
  line, not a missing one). `cumulative` resets to 0 at the start of the selected range, not at
  account creation - i.e. it's "cumulative within this window", which is what picking a range
  filter implies. Date-range math lives in `backend/src/lib/dateRange.ts`, anchored on the
  server's own UTC date so every viewer sees the same window edges.
- **editing/deleting** a run only checks that entry's own `user_id`, independent of current
  category membership - leaving running doesn't take away your ability to fix a past entry.
- the frontend (`frontend/src/features/running/`) follows the brief's section order exactly:
  summary, rankings, graph, recent activity, add run. `MultiUserLineChart` (in `components/`,
  not `features/running/`) is the first genuinely shared piece of chart infrastructure - it
  takes `{dates, series}` and nothing running-specific, so LeetCode's graphs can reuse it
  directly instead of duplicating chart setup.
- chart line colors are assigned deterministically per user id (`lib/chartColors.ts`) so the
  same person is always the same color, without needing to persist anything.
- `RunningPage` (and its recharts dependency, by far the app's heaviest) is route-split with
  `React.lazy` - visiting `/` or `/explore` never downloads the charting library.

## leetcode

The second specialized category (`domain/leetcode.ts`, `routes/leetcode.ts`), sharing the same
access-control helpers and range/graph math as running rather than duplicating them. Two
differences from running drove real design decisions:

- **adding is a batch operation**: `POST /categories/:id/leetcode-entries` takes one
  `activityDate` plus an array of problems and creates each as its own independent entry in one
  transaction, so logging five problems from one contest is one request, not five.
- **duplicate problem numbers are allowed and marked, but still count**: identity is the
  `(user, problem_number)` pair, never the name (names can have typos or translated variants).
  Whichever entry for a given number was created first is "the original"; every later one for
  that same user+number is flagged `isDuplicate: true` (via a `row_number() over (partition by
user_id, problem_number order by created_at)` window function in the feed query) but still
  counts toward totals/rankings/graphs - the documented, centralized choice from the brief,
  computed in exactly one place rather than re-decided per view.
- rankings support `total`/`easy`/`medium`/`hard` (vs. running's `runs`/`miles`), and the graph's
  `metric` doubles as a difficulty filter - `total` graphs everything, `easy`/`medium`/`hard`
  restrict the underlying query to that difficulty, rather than trying to cram four
  difficulty-per-user series into one chart.

The frontend reuses `MultiUserLineChart` and `SegmentedControl` directly - LeetCode's graph
component is almost entirely controls wiring, not chart code. Two more shared components came
out of this PR once the exact same shape showed up twice: `StatGrid` (summary cards) and
`RankingList` (the rank/name/metric row). `RankingList` in particular fixed a real bug caught in
manual testing: leetcode's secondary line (`"12 easy · 5 medium · 1 hard · 18 total"`) is much
longer than running's (`"9.2 mi"`), and squeezed display names down to a couple of characters on
narrow screens. The fix - stacking name and metrics vertically below ~480px instead of fighting
for horizontal space - is exactly the compact mobile row the brief's rankings section describes,
which running's original row happened not to violate only because its secondary text was short.

## home dashboard

`GET /dashboard/activity` (`domain/dashboard.ts`) is the one cross-category endpoint in the
app - everything else scopes to a single category. It answers "what's been happening recently"
across every category the user actually has access to (joined global + owned private), merged
into one feed and sorted newest-first.

Rather than one UNION query across three differently-shaped extension tables, it runs one query
per category _type_ actually present (running/leetcode/generic) and merges the results in
memory - simpler to read and test than reconciling column types across a SQL UNION, and cheap at
this app's scale. It reuses `listMyCategories` for the access-control boundary (so "which
categories can this user see" is answered in exactly one place) and a new
`summarizeGenericEntry` helper pulled out of `genericEntries.ts` for formatting a generic value
as a one-line summary ("3 bottles", "25 min") - the same formatting the per-category feed would
use, not a second definition of it.

The frontend's home page (`features/home/HomePage.tsx`) is this feed plus the "your categories"
quick-links list already built in the app-shell PR.

## custom categories

Creating a category (Explore's "+ create category") always produces `type: "generic"` -
running/leetcode are seeded built-ins, never user-creatable. The generic tracker page
(`features/category/CategoryPage.tsx`) reuses the PR5 entry endpoints for CRUD, plus a new
`domain/genericMetrics.ts` for stats/rankings/graphs generated from the category's `inputType`
rather than a user-defined formula, per the brief:

- **number/duration**: total, average per entry, average per active day, count. (Average per
  active day divides by distinct `activity_date` count, not entry count - two waters logged on
  the same day count as one active day, matching running's identical distinction.)
- **boolean**: completed count, completion percentage, count.
- **time**: count only - no invented aggregate like "total time". Both `getGenericRankings` and
  `getGenericGraphData` return `null` for time categories, and the frontend hides those sections
  entirely rather than rendering an empty chart.

Rankings only render for **global** categories - a private category's "ranking" would just be
one person, so the frontend skips the section outright rather than showing a list of one (the
backend doesn't special-case this; it happily ranks a private category's sole member if asked,
same as it would for a group of one in real life - the frontend's "global only" check is what
actually withholds the section). The graph is shared with running/leetcode's
`MultiUserLineChart` unchanged.

One real bug surfaced writing the boolean metrics: Postgres has no `sum(boolean)`, so summing
`boolean_value` directly (as an early draft did) threw at query time rather than failing to
typecheck - caught by running the integration tests against real Postgres, not by TypeScript.
Fixed the same way `leetcode.ts` already handled per-difficulty counts: `sum(case when
boolean_value then 1 else 0 end)`.

`GenericEntryForm` (`features/category/`) is the one input UI that actually varies by type: a
number field labeled with the category's unit, a duration field in minutes (converted to/from
the stored seconds), a native time input, or a checkbox - selected once by `inputType` rather
than four separate form components.

## pwa

`vite-plugin-pwa` (`frontend/vite.config.ts`) generates the manifest and service worker at
build time - there's nothing to configure at runtime. `registerSW({ immediate: true })` in
`main.tsx` opts into `autoUpdate`: a new deploy's service worker takes over silently on next
load rather than showing an in-app "update available" prompt, the right tradeoff for a small
friend group over a public app where surprising someone mid-session matters more.

The service worker precaches only the built app shell (JS/CSS/HTML/icons) - it has no knowledge
of the API's origin and no `runtimeCaching` rules for it, so app data is never served stale from
cache. This was verified for real rather than assumed: built the app, served it with `vite
preview`, confirmed the manifest is fetchable, the service worker reaches `activated` state, and

- the actual point of a PWA's offline story - that reloading with the network fully disabled
  still renders the app shell instead of a browser error page (an API call would still fail
  offline, correctly, since nothing here claims to work without a network).

Icons (`frontend/public/icons/`) are generated from `frontend/icon-source.svg` (a plain
black-square-and-glyph design matching the app's own black/white palette) via `sharp` - see the
git history for the one-off generation script if the source ever needs to change; regenerate at
192/512/512-maskable/180 (apple-touch-icon)/32 (favicon) if it does.

Mobile chrome accounts for iOS's notch/home-indicator safe areas (`viewport-fit=cover` +
`env(safe-area-inset-*)` in the sticky mobile header and the hamburger menu overlay) - both use
`box-sizing: content-box` deliberately, since the app's usual `border-box` reset would let a
real device's safe-area padding shrink the 52px icon row instead of adding space above it.

## activation

New accounts are created with `activated = false`. The app owner flips this to `true` directly
in the database once they recognize the person signing up — there's no self-serve approval flow.
This is enforced server-side on every protected API request (see `requireActivated` above), not
just hidden in the UI. `GET /profile` is the one exception - it only requires authentication, not
activation, so a signed-in-but-inactive user can still see their own "awaiting activation" state.
Every category/entry endpoint requires activation.

## categories and membership

- `GET /explore` — global categories only, with `joined` and `memberCount` for the current user.
  Private categories can never appear here.
- `GET /categories` — categories the current user actually has access to: global categories
  they've joined, plus private categories they created.
- `POST /categories` — create a category (always `type: "generic"` - running/leetcode are the
  only specialized types and are seeded, not user-creatable). Creating a global category
  auto-joins the creator; a private category has no membership row at all - access is just
  `created_by = current user`.
- `GET /categories/:id` — a private category owned by someone else comes back as `404`, not
  `403`, so its existence isn't confirmed to non-owners.
- `POST` / `DELETE /categories/:id/membership` — join / leave a global category. Both are
  idempotent (joining twice or leaving when not a member just succeeds) and joining a private
  category is rejected with `400`. Leaving never deletes the user's entries in that category -
  they remain as historical data.

This logic lives in `backend/src/domain/categories.ts` and is covered by integration tests in
`categories.test.ts` that run against a real (migrated) Postgres - see [testing](#testing).

## entries

The fundamental unit of tracking is an independent entry, not a daily aggregate - a user can log
several entries in the same category on the same `activityDate`, and they stay separate rows
all the way down (see the [schema overview](#schema-overview)).

`backend/src/domain/genericEntries.ts` implements the full CRUD + list cycle for generic
categories (number/duration/time/boolean), via `/categories/:id/entries` (`GET`/`POST`) and
`/categories/:id/entries/:entryId` (`PATCH`/`DELETE`). Running and LeetCode will get their own
domain modules with their own specialized validation (mileage; difficulty/number/name +
duplicate detection) added to the same route file in their own PRs, rather than being force-fit
into the generic system - but they share the access-control helpers this PR introduced:

- `assertCategoryReadableBy` (in `domain/categories.ts`) - private category → 404 for
  non-owners; global category → readable by any activated user, joined or not.
- `assertCategoryWritableBy` - same, but a global category also requires active membership
  before you can add an entry to it.
- Editing/deleting an entry only ever checks that entry's own `user_id` against the requester -
  deliberately independent of current category membership, so leaving a category never revokes
  your ability to manage your own historical entries in it.

Dates: `activityDate` must be a real calendar date (validated, not just regex-shaped) and can't
be in the future. Since no timezone is stored per user, "future" is checked generously (up to
24h ahead of the server's own UTC date) rather than against the server's exact current date -
see the comment in `backend/src/lib/activityDate.ts` for why a tighter check would incorrectly
reject a legitimate "today" entry from someone far enough east of UTC.

## final QA pass

Before calling v1 done, went back through everything already built with a specific checklist
rather than re-reading each PR's own notes:

- **authorization**: every route in `routes/*.ts` gates on `[app.authenticate,
app.requireActivated]` except the two intentional exceptions - `/health` (no auth at all) and
  `GET`/`PATCH /profile` (authenticate only, so an inactive user can still see their own status).
  Every "current user" reference in every domain function traces back to
  `request.authContext!.user.id`, never to a client-supplied id in a body or param - checked by
  grepping for anywhere a `targetUserId`-style parameter is threaded through
  (`genericMetrics.ts`, `leetcode.ts`, `running.ts`'s own-stats functions) and confirming the
  route always passes the authenticated id for both "who's asking" and "whose stats", never
  letting a client ask for someone else's.
- **XSS / secrets**: no `dangerouslySetInnerHTML` anywhere; no `outline: none` suppressing focus
  rings anywhere; no reference to the Supabase service role key anywhere in the codebase (it's
  never needed - see [authentication](#authentication)).
- **contrast**: the three accent colors against the app's white background all clear WCAG AA's
  4.5:1 for normal text (green ~5.3:1, red ~5.3:1, yellow ~4.9:1) - checked by hand since nothing
  in the app had verified this before.
- **a real mobile layout bug**, found by actually testing a 320px-wide viewport (iPhone SE)
  rather than assuming 390px+ coverage generalizes down: `RunForm`'s date+miles fields sat in a
  flex row without `min-width: 0` on the flex item or `width: 100%` on the input, so the number
  input's browser-default intrinsic width forced 52px of horizontal page overflow - the exact
  "no accidental horizontal scrolling" failure the brief calls out. The same row-of-inputs
  pattern appears in four other forms; checked each one individually rather than pattern-matching
  the fix everywhere, since two of them (`AuthScreen`, `CreateCategoryForm`) turned out to
  already be safe for a different reason (their fields are direct children of a `column`-direction
  flex parent, which stretches them to full width by default) and didn't need touching.
- **accessibility**: form error banners (six of them, across running/leetcode/generic/category-
  creation/auth) had no `role="alert"`, so a screen reader user submitting an invalid form got no
  announcement that anything had gone wrong - the text was visible but silent. Added `role="alert"`
  to all six plus `role="status"` to the settings page's "saved." confirmation.
- **empty/loading/error states**: spot-checked every list-rendering component
  (rankings/feed/graph across running, leetcode, and generic categories) for all three states -
  all were already handled per-component from when each was originally built, not deferred to
  this pass.

`npm run typecheck`, `npm run lint`, `npm run test` (68 backend + 15 frontend), and
`npm run build` are all green as of this PR.
