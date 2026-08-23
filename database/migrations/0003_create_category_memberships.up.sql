-- explicit membership in a global category. private categories don't use this table -
-- access to a private category is determined by categories.created_by instead.
create table category_memberships (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references categories (id) on delete cascade,
  user_id uuid not null references profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  unique (category_id, user_id)
);

create index category_memberships_user_idx on category_memberships (user_id);

comment on table category_memberships is 'tracks which users have joined which global categories';
