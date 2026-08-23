-- exactly one of these is populated, matching the owning category's input_type.
create table generic_entries (
  entry_id uuid primary key references entries (id) on delete cascade,
  number_value numeric,
  duration_seconds integer,
  time_value time,
  boolean_value boolean,
  constraint generic_entries_number_positive check (number_value is null or number_value >= 0),
  constraint generic_entries_duration_positive check (
    duration_seconds is null or duration_seconds >= 0
  ),
  constraint generic_entries_exactly_one_value check (
    num_nonnulls(number_value, duration_seconds, time_value, boolean_value) = 1
  )
);

comment on table generic_entries is 'specialized data for entries belonging to a user-created generic category';
