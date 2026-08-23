# running & stuff

A small, shared activity tracker for a group of friends — join a category (running, leetcode,
or something custom), log entries, and see how everyone's doing. Built as an installable
mobile-first PWA with a desktop view too.

## architecture

```
running-and-stuff/
  frontend/   react + vite + typescript (ui, PWA)
  backend/    fastify + typescript (api, auth verification, business logic)
  database/   postgres migrations + seed data (added in a later PR)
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

Requires Node.js 20+.

```bash
npm install
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env.local
npm run dev
```

This starts the backend on `http://localhost:3001` and the frontend on `http://localhost:5173`.

Supabase project setup, environment variables for auth/database, and migrations will be
documented here as those pieces land (see the PR history — this is being built incrementally).

## scripts

Run from the repo root; each fans out to both workspaces.

```bash
npm run dev         # start backend + frontend in dev mode
npm run build        # production build of both workspaces
npm run lint         # lint both workspaces
npm run typecheck    # typecheck both workspaces
npm run test         # run backend tests
npm run format        # format the repo with prettier
npm run format:check # check formatting without writing
```

## environment variables

Each workspace has its own `.env.example` documenting what it needs. As a rule:

- anything prefixed `VITE_` is bundled into the frontend build and is safe to expose in the
  browser (e.g. the Supabase URL and anon key).
- backend secrets (database credentials, the Supabase **service role** key) live only in
  `backend/.env` and are never sent to the frontend.

## activation

New accounts are created with `activated = false`. The app owner flips this to `true` directly
in the database once they recognize the person signing up — there's no self-serve approval flow.
This is enforced server-side on every protected API request, not just hidden in the UI.
