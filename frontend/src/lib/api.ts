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
