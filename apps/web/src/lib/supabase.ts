import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  createClerkSupabaseClient as createClerkClient,
  isSupabaseConfig,
} from "@saarthi/core/supabase-client";

const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
const rawPublishableKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ?? "";

export const isSupabaseConfigured = isSupabaseConfig(rawUrl, rawPublishableKey);

export const supabaseConfig = {
  url: rawUrl,
  publishableKey: rawPublishableKey,
  isConfigured: isSupabaseConfigured,
} as const;

export function createClerkSupabaseClient(
  getAccessToken: () => Promise<string | null>,
): SupabaseClient | null {
  return createClerkClient(rawUrl, rawPublishableKey, getAccessToken);
}

// Legacy browser client kept only while migrating AuthGate to Clerk in PR 2.
// Never falls back to any dead or hardcoded Supabase project.
export const supabase: SupabaseClient = createClient(
  isSupabaseConfigured ? rawUrl : "https://unconfigured.supabase.invalid",
  isSupabaseConfigured ? rawPublishableKey : "unconfigured-publishable-key",
  {
    auth: {
      persistSession: isSupabaseConfigured,
      autoRefreshToken: isSupabaseConfigured,
      detectSessionInUrl: isSupabaseConfigured,
      flowType: "pkce",
    },
  },
);

export const authProviderAvailability = {
  email: isSupabaseConfigured,
  google: false,
  phone: false,
} as const;
