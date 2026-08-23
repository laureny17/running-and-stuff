import { describe, expect, it } from 'vitest';
import { formatAuthError } from './formatAuthError.js';

describe('formatAuthError', () => {
  it('replaces raw fetch/network failures with a friendly message', () => {
    expect(formatAuthError('Failed to fetch')).toBe(
      "couldn't reach the server. check your connection and try again.",
    );
    expect(formatAuthError('NetworkError when attempting to fetch resource')).toBe(
      "couldn't reach the server. check your connection and try again.",
    );
  });

  it('lowercases other auth error messages', () => {
    expect(formatAuthError('Invalid login credentials')).toBe('invalid login credentials');
  });
});
