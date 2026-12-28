import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  createClerkSupabaseClient as createClerkClient,
  isSupabaseConfig,
} from "@saarthi/core/supabase-client";

const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
const rawPublishableKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ?? "";

export const isSupabaseConfigured = isSupabaseConfig(rawUrl, rawPublishableKey);

export function createClerkSupabaseClient(
  getAccessToken: () => Promise<string | null>,
): SupabaseClient | null {
  return createClerkClient(rawUrl, rawPublishableKey, getAccessToken);
}

/** Not signed in to anything: for the public waiting list only. */
export const supabase: SupabaseClient = createClient(
  isSupabaseConfigured ? rawUrl : "https://unconfigured.supabase.invalid",
  isSupabaseConfigured ? rawPublishableKey : "unconfigured-publishable-key",
  { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } },
);
