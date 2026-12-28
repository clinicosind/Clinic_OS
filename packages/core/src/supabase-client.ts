import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export function isSupabaseConfig(url: string, publishableKey: string): boolean {
  return Boolean(
    url &&
      publishableKey &&
      !url.includes("your-project.supabase.co") &&
      !publishableKey.includes("replace-me"),
  );
}

/**
 * Creates a Supabase client authenticated via a Clerk session token using
 * Supabase's native Third-Party Auth integration (no shared JWT secret).
 */
export function createClerkSupabaseClient(
  url: string,
  publishableKey: string,
  getAccessToken: () => Promise<string | null>,
): SupabaseClient | null {
  if (!isSupabaseConfig(url, publishableKey)) return null;
  return createClient(url, publishableKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    accessToken: async () => (await getAccessToken()) ?? null,
  });
}
