"use client";

import { useMemo } from "react";
import { createResearchRepository, type ResearchRepository } from "@saarthi/core/store/research-repository";
import { useAuth } from "@/src/components/AuthGate";
import { createClerkSupabaseClient } from "@/src/lib/supabase";

/** Research papers as the signed-in person. Null when the database isn't set up here. */
export function useResearchRepository(): ResearchRepository | null {
  const { getSupabaseToken } = useAuth();
  return useMemo(() => {
    const client = createClerkSupabaseClient(getSupabaseToken);
    return client && createResearchRepository(client);
  }, [getSupabaseToken]);
}
