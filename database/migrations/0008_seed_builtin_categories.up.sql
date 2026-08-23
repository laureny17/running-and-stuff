-- built-in global categories. created_by is null because these are system-seeded,
-- not created by a user. `key` is the stable identifier the app looks up by,
-- rather than hard-coding these categories' ids anywhere.
insert into categories (key, type, name, visibility, input_type, unit) values
  ('running', 'running', 'running', 'global', null, null),
  ('leetcode', 'leetcode', 'leetcode', 'global', null, null);
