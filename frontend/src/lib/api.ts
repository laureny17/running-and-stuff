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
      'content-type': 'application/json',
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
