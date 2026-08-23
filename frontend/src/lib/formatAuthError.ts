// supabase-js error messages are reasonably user-facing already, but raw network/fetch
// failures read as technical noise, and everything needs to match the app's lowercase copy.
export function formatAuthError(message: string): string {
  if (/failed to fetch|network|load failed/i.test(message)) {
    return "couldn't reach the server. check your connection and try again.";
  }
  return message.toLowerCase();
}
