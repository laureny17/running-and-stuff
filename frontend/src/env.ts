const apiUrl = import.meta.env.VITE_API_URL;
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!apiUrl || !supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    'missing required environment variables: VITE_API_URL, VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY',
  );
}

export const env = {
  apiUrl,
  supabaseUrl,
  supabaseAnonKey,
};
