-- application profile for each Supabase auth user.
-- no authentication secrets live here - Supabase Auth owns those.
create table profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null,
  activated boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_display_name_length check (
    char_length(btrim(display_name)) between 1 and 20
  )
);

comment on table profiles is 'application-level user profile, one per Supabase auth user';
comment on column profiles.activated is 'gates access to protected functionality; flipped manually by the app owner';
