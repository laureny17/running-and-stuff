-- local-only stub of the parts of supabase's `auth` schema our migrations/tests depend on
-- (profiles.id references auth.users.id, and the handle_new_user trigger reads from it).
-- a real supabase project already has the full auth schema - this file is never run there,
-- only against the throwaway postgres container used for local dev and tests.
create schema if not exists auth;

create table if not exists auth.users (
  id uuid primary key default gen_random_uuid(),
  email text,
  raw_user_meta_data jsonb not null default '{}'::jsonb
);
