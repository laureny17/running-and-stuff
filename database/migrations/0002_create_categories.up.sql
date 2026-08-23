-- a category is the central organizing concept (running, leetcode, or a user-created tracker).
-- `type` selects specialized behavior; `key` is a stable slug for built-in categories only.
create table categories (
  id uuid primary key default gen_random_uuid(),
  key text unique,
  type text not null,
  name text not null,
  visibility text not null,
  input_type text,
  unit text,
  created_by uuid references profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint categories_type_check check (type in ('running', 'leetcode', 'generic')),
  constraint categories_visibility_check check (visibility in ('global', 'private')),
  constraint categories_input_type_check check (
    input_type is null or input_type in ('number', 'duration', 'time', 'boolean')
  ),
  constraint categories_name_length check (char_length(btrim(name)) between 1 and 50),
  -- input_type/unit only apply to the generic category system; running and leetcode
  -- have their own specialized entry schemas and don't use them.
  constraint categories_generic_input_type check (
    (type = 'generic' and input_type is not null) or
    (type != 'generic' and input_type is null and unit is null)
  ),
  -- a private category must have an owner; a global category may be system-seeded (no owner).
  constraint categories_private_has_owner check (
    visibility = 'global' or created_by is not null
  )
);

create index categories_visibility_idx on categories (visibility);
create index categories_created_by_idx on categories (created_by);

comment on table categories is 'a shared or personal activity tracker; running/leetcode are seeded built-ins';
comment on column categories.key is 'stable slug for built-in categories (e.g. running, leetcode); null for user-created categories';
comment on column categories.type is 'selects specialized domain behavior: running, leetcode, or generic';
comment on column categories.visibility is 'global categories are discoverable in explore and joined explicitly; private categories are personal';
