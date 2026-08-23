create table running_entries (
  entry_id uuid primary key references entries (id) on delete cascade,
  distance_miles numeric(6, 2) not null,
  constraint running_entries_distance_positive check (distance_miles > 0)
);

comment on table running_entries is 'specialized data for entries belonging to the built-in running category';
