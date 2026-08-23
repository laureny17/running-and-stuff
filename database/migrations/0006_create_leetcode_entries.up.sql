create table leetcode_entries (
  entry_id uuid primary key references entries (id) on delete cascade,
  difficulty text not null,
  problem_number integer not null,
  problem_name text not null,
  constraint leetcode_entries_difficulty_check check (difficulty in ('easy', 'medium', 'hard')),
  constraint leetcode_entries_problem_number_positive check (problem_number > 0),
  constraint leetcode_entries_problem_name_length check (
    char_length(btrim(problem_name)) between 1 and 200
  )
);

create index leetcode_entries_problem_number_idx on leetcode_entries (problem_number);

comment on table leetcode_entries is 'specialized data for entries belonging to the built-in leetcode category; duplicate problem numbers per user are allowed and marked in the UI, not prevented here';
