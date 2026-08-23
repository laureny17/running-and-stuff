-- defense in depth: the application never queries postgres through supabase's PostgREST/RLS
-- layer (the backend connects directly with a role that bypasses RLS, and the frontend only
-- uses supabase for auth). enabling RLS with no policies means that even if the PostgREST
-- layer were ever exposed, the anon/authenticated roles it uses could not read or write
-- anything here.
alter table profiles enable row level security;
alter table categories enable row level security;
alter table category_memberships enable row level security;
alter table entries enable row level security;
alter table running_entries enable row level security;
alter table leetcode_entries enable row level security;
alter table generic_entries enable row level security;
