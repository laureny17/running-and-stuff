-- the fundamental unit of tracking is an independent entry, not a daily aggregate.
-- a user may create multiple entries for the same category on the same activity_date.
-- category-specific data lives in a 1:1 extension table (running_entries, leetcode_entries,
-- generic_entries) so new category types don't require reshaping this table.
create table entries (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references categories (id) on delete cascade,
  user_id uuid not null references profiles (id) on delete cascade,
  activity_date date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index entries_category_idx on entries (category_id);
create index entries_user_idx on entries (user_id);
create index entries_category_date_idx on entries (category_id, activity_date);
create index entries_category_user_idx on entries (category_id, user_id);
create index entries_category_user_date_idx on entries (category_id, user_id, activity_date);

comment on table entries is 'one row per logged activity event; days are an aggregation dimension, not the storage model';
