import { env } from '../env.js';
import { supabase } from './supabaseClient.js';

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;

  const response = await fetch(`${env.apiUrl}${path}`, {
    ...init,
    headers: {
      // only set content-type when there's actually a body - fastify's default JSON body
      // parser throws FST_ERR_CTP_EMPTY_JSON_BODY for a bodyless request that still declares
      // application/json, which broke every bodyless call (join/leave/delete-entry) with a 400
      // before auth even ran. Real HTTP requests trigger fastify's content-type parser this
      // way; app.inject() in tests doesn't, which is how this got past every earlier test.
      ...(init.body ? { 'content-type': 'application/json' } : {}),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...init.headers,
    },
  });

  if (!response.ok) {
    const body = await response.json().catch(() => ({ error: 'request failed' }));
    throw new ApiError(response.status, body.error ?? 'request failed');
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}

export interface ProfileDto {
  id: string;
  displayName: string;
  activated: boolean;
  createdAt: string;
  updatedAt: string;
}

export function getProfile(): Promise<{ profile: ProfileDto }> {
  return request('/profile');
}

export function updateProfile(displayName: string): Promise<{ profile: ProfileDto }> {
  return request('/profile', {
    method: 'PATCH',
    body: JSON.stringify({ displayName }),
  });
}

export type CategoryVisibility = 'global' | 'private';
export type CategoryType = 'running' | 'leetcode' | 'generic';
export type CategoryInputType = 'number' | 'duration' | 'time' | 'boolean';

export interface CategoryDto {
  id: string;
  key: string | null;
  type: CategoryType;
  name: string;
  visibility: CategoryVisibility;
  inputType: CategoryInputType | null;
  unit: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ExploreCategoryDto extends CategoryDto {
  joined: boolean;
  memberCount: number;
}

export function getExploreCategories(): Promise<{ categories: ExploreCategoryDto[] }> {
  return request('/explore');
}

export function getMyCategories(): Promise<{ categories: CategoryDto[] }> {
  return request('/categories');
}

export interface CategoryDetailDto extends CategoryDto {
  joined: boolean;
  memberCount: number | null;
}

export function getCategory(categoryId: string): Promise<{ category: CategoryDetailDto }> {
  return request(`/categories/${categoryId}`);
}

export function joinCategory(categoryId: string): Promise<void> {
  return request(`/categories/${categoryId}/membership`, { method: 'POST' });
}

export function leaveCategory(categoryId: string): Promise<void> {
  return request(`/categories/${categoryId}/membership`, { method: 'DELETE' });
}

export type CreateCategoryInput =
  | { name: string; visibility: CategoryVisibility; inputType: 'number'; unit: string }
  | { name: string; visibility: CategoryVisibility; inputType: 'duration'; unit: string }
  | { name: string; visibility: CategoryVisibility; inputType: 'time' }
  | { name: string; visibility: CategoryVisibility; inputType: 'boolean' };

export function createCategory(body: CreateCategoryInput): Promise<{ category: CategoryDto }> {
  return request('/categories', { method: 'POST', body: JSON.stringify(body) });
}

export interface GenericEntryDto {
  id: string;
  categoryId: string;
  userId: string;
  displayName: string;
  activityDate: string;
  createdAt: string;
  updatedAt: string;
  value: number | string | boolean;
}

export function getGenericEntries(categoryId: string): Promise<{ entries: GenericEntryDto[] }> {
  return request(`/categories/${categoryId}/entries`);
}

export function createGenericEntry(
  categoryId: string,
  body: { activityDate: string; value: number | string | boolean },
): Promise<{ entry: GenericEntryDto }> {
  return request(`/categories/${categoryId}/entries`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export function updateGenericEntry(
  categoryId: string,
  entryId: string,
  body: Partial<{ activityDate: string; value: number | string | boolean }>,
): Promise<{ entry: GenericEntryDto }> {
  return request(`/categories/${categoryId}/entries/${entryId}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  });
}

export function deleteGenericEntry(categoryId: string, entryId: string): Promise<void> {
  return request(`/categories/${categoryId}/entries/${entryId}`, { method: 'DELETE' });
}

export interface GenericStatsDto {
  count: number;
  total: number | null;
  average: number | null;
  averagePerActiveDay: number | null;
  completedCount: number | null;
  completionPercentage: number | null;
}

export function getGenericStats(categoryId: string): Promise<{ stats: GenericStatsDto }> {
  return request(`/categories/${categoryId}/generic/stats`);
}

export interface GenericRankingDto extends GenericStatsDto {
  userId: string;
  displayName: string;
}

export function getGenericRankings(
  categoryId: string,
): Promise<{ rankings: GenericRankingDto[] | null }> {
  return request(`/categories/${categoryId}/generic/rankings`);
}

export interface GenericGraphDto {
  dates: string[];
  series: { userId: string; displayName: string; values: number[] }[];
}

export function getGenericGraph(
  categoryId: string,
  params: { view: GraphView; range: GraphRange },
): Promise<{ graph: GenericGraphDto | null }> {
  const query = new URLSearchParams(params).toString();
  return request(`/categories/${categoryId}/generic/graph?${query}`);
}

export interface RunningEntryDto {
  id: string;
  categoryId: string;
  userId: string;
  displayName: string;
  activityDate: string;
  createdAt: string;
  updatedAt: string;
  distanceMiles: number;
}

export function getRunningEntries(categoryId: string): Promise<{ entries: RunningEntryDto[] }> {
  return request(`/categories/${categoryId}/running-entries`);
}

export function createRunningEntry(
  categoryId: string,
  body: { activityDate: string; distanceMiles: number },
): Promise<{ entry: RunningEntryDto }> {
  return request(`/categories/${categoryId}/running-entries`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export function updateRunningEntry(
  categoryId: string,
  entryId: string,
  body: Partial<{ activityDate: string; distanceMiles: number }>,
): Promise<{ entry: RunningEntryDto }> {
  return request(`/categories/${categoryId}/running-entries/${entryId}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  });
}

export function deleteRunningEntry(categoryId: string, entryId: string): Promise<void> {
  return request(`/categories/${categoryId}/running-entries/${entryId}`, { method: 'DELETE' });
}

export type RunningRankingMetric = 'runs' | 'miles';

export interface RunningRankingDto {
  userId: string;
  displayName: string;
  runCount: number;
  totalMiles: number;
  averageMiles: number;
  longestRun: number;
}

export function getRunningRankings(
  categoryId: string,
  metric: RunningRankingMetric,
): Promise<{ rankings: RunningRankingDto[] }> {
  return request(`/categories/${categoryId}/running/rankings?metric=${metric}`);
}

export interface RunningStatsDto {
  totalRuns: number;
  totalMiles: number;
  averageMiles: number;
  longestRun: number;
}

export function getRunningStats(categoryId: string): Promise<{ stats: RunningStatsDto }> {
  return request(`/categories/${categoryId}/running/stats`);
}

export type GraphRange = '7d' | '30d' | '90d' | 'all';
export type GraphView = 'daily' | 'cumulative';

export interface RunningGraphDto {
  dates: string[];
  series: { userId: string; displayName: string; values: number[] }[];
}

export function getRunningGraph(
  categoryId: string,
  params: { metric: RunningRankingMetric; view: GraphView; range: GraphRange },
): Promise<RunningGraphDto> {
  const query = new URLSearchParams(params).toString();
  return request(`/categories/${categoryId}/running/graph?${query}`);
}

export type LeetcodeDifficulty = 'easy' | 'medium' | 'hard';

export interface LeetcodeEntryDto {
  id: string;
  categoryId: string;
  userId: string;
  displayName: string;
  activityDate: string;
  createdAt: string;
  updatedAt: string;
  difficulty: LeetcodeDifficulty;
  problemNumber: number;
  problemName: string;
  isDuplicate: boolean;
}

export interface ProblemInput {
  difficulty: LeetcodeDifficulty;
  problemNumber: number;
  problemName: string;
}

export function getLeetcodeEntries(categoryId: string): Promise<{ entries: LeetcodeEntryDto[] }> {
  return request(`/categories/${categoryId}/leetcode-entries`);
}

export function createLeetcodeEntries(
  categoryId: string,
  body: { activityDate: string; problems: ProblemInput[] },
): Promise<{ entries: LeetcodeEntryDto[] }> {
  return request(`/categories/${categoryId}/leetcode-entries`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export function updateLeetcodeEntry(
  categoryId: string,
  entryId: string,
  body: Partial<{
    activityDate: string;
    difficulty: LeetcodeDifficulty;
    problemNumber: number;
    problemName: string;
  }>,
): Promise<{ entry: LeetcodeEntryDto }> {
  return request(`/categories/${categoryId}/leetcode-entries/${entryId}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  });
}

export function deleteLeetcodeEntry(categoryId: string, entryId: string): Promise<void> {
  return request(`/categories/${categoryId}/leetcode-entries/${entryId}`, { method: 'DELETE' });
}

export type LeetcodeRankingMetric = 'total' | LeetcodeDifficulty;

export interface LeetcodeRankingDto {
  userId: string;
  displayName: string;
  total: number;
  easy: number;
  medium: number;
  hard: number;
}

export function getLeetcodeRankings(
  categoryId: string,
  metric: LeetcodeRankingMetric,
): Promise<{ rankings: LeetcodeRankingDto[] }> {
  return request(`/categories/${categoryId}/leetcode/rankings?metric=${metric}`);
}

export interface LeetcodeStatsDto {
  total: number;
  easy: number;
  medium: number;
  hard: number;
}

export function getLeetcodeStats(categoryId: string): Promise<{ stats: LeetcodeStatsDto }> {
  return request(`/categories/${categoryId}/leetcode/stats`);
}

export interface LeetcodeGraphDto {
  dates: string[];
  series: { userId: string; displayName: string; values: number[] }[];
}

export function getLeetcodeGraph(
  categoryId: string,
  params: { metric: LeetcodeRankingMetric; view: GraphView; range: GraphRange },
): Promise<LeetcodeGraphDto> {
  const query = new URLSearchParams(params).toString();
  return request(`/categories/${categoryId}/leetcode/graph?${query}`);
}

export interface DashboardActivityDto {
  id: string;
  categoryId: string;
  categoryName: string;
  categoryKey: string | null;
  userId: string;
  displayName: string;
  activityDate: string;
  createdAt: string;
  summary: string;
}

export function getDashboardActivity(): Promise<{ activity: DashboardActivityDto[] }> {
  return request('/dashboard/activity');
}
