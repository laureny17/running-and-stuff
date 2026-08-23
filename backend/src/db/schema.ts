import type { ColumnType, Generated } from 'kysely';

/**
 * Mirrors the tables created in database/migrations. Kept in sync by hand - the schema is
 * small and changes infrequently enough that codegen would be more ceremony than it's worth.
 */
export interface Database {
  profiles: ProfilesTable;
  categories: CategoriesTable;
  category_memberships: CategoryMembershipsTable;
  entries: EntriesTable;
  running_entries: RunningEntriesTable;
  leetcode_entries: LeetcodeEntriesTable;
  generic_entries: GenericEntriesTable;
}

type Timestamp = ColumnType<Date, string | Date | undefined, string | Date>;

export interface ProfilesTable {
  id: string;
  display_name: string;
  activated: boolean;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export type CategoryType = 'running' | 'leetcode' | 'generic';
export type CategoryVisibility = 'global' | 'private';
export type CategoryInputType = 'number' | 'duration' | 'time' | 'boolean';

export interface CategoriesTable {
  id: Generated<string>;
  key: string | null;
  type: CategoryType;
  name: string;
  visibility: CategoryVisibility;
  input_type: CategoryInputType | null;
  unit: string | null;
  created_by: string | null;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface CategoryMembershipsTable {
  id: Generated<string>;
  category_id: string;
  user_id: string;
  joined_at: Timestamp;
}

export interface EntriesTable {
  id: Generated<string>;
  category_id: string;
  user_id: string;
  // stored/retrieved as a plain 'YYYY-MM-DD' string - see db/client.ts for why.
  activity_date: string;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface RunningEntriesTable {
  entry_id: string;
  distance_miles: string;
}

export type LeetcodeDifficulty = 'easy' | 'medium' | 'hard';

export interface LeetcodeEntriesTable {
  entry_id: string;
  difficulty: LeetcodeDifficulty;
  problem_number: number;
  problem_name: string;
}

export interface GenericEntriesTable {
  entry_id: string;
  number_value: string | null;
  duration_seconds: number | null;
  time_value: string | null;
  boolean_value: boolean | null;
}
