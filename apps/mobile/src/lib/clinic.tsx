import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { AppState } from "react-native";

import type { ActorContext, ClinicRepository, ClinicSnapshot } from "@saarthi/core/store/clinic-repository";
import { buildEmptySandboxSnapshot, createSandboxRepository } from "@saarthi/core/store/sandbox-repository";
import { createSupabaseRepository } from "@saarthi/core/store/supabase-repository";
import { createClerkSupabaseClient } from "@saarthi/core/supabase-client";
import type { ActionResult } from "@saarthi/core/types";
import { hasClerk, useAuth } from "./auth";
import { buildMobileDemo } from "./demo";
import { phoneStorage } from "./phone";
import type { AppUser } from "./session";

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim() ?? "";
const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ?? "";
const SANDBOX_KEY = "saarthi.clinic.sandbox.v1";

type Clinic = ClinicSnapshot & {
  mode: "supabase" | "sandbox";
  actor: ActorContext;
  loading: boolean;
  loadError: string | null;
  refresh: () => Promise<void>;
  /** Runs one change through the shared repository, then reloads what the screens show. */
  run: <T>(
    action: (repo: ClinicRepository, actor: ActorContext) => Promise<ActionResult<T>>,
  ) => Promise<ActionResult<T>>;
  resetDemo?: () => void;
};

const ClinicContext = createContext<Clinic | null>(null);

export function useClinic(): Clinic {
  const clinic = useContext(ClinicContext);
  if (!clinic) throw new Error("useClinic must be used inside ClinicProvider");
  return clinic;
}

export function ClinicProvider({ user, waiting, children }: {
  user: AppUser;
  /** Shown until the first load works, so a slow or failed load never looks like an empty clinic. */
  waiting: (error: string | null, retry: () => void, loading: boolean) => ReactNode;
  children: ReactNode;
}) {
  const { getToken } = useAuth();
  const { id, fullName, email, clinicName, requestedRole } = user;

  const { repo, sandbox } = useMemo(() => {
    const client = hasClerk ? createClerkSupabaseClient(supabaseUrl, supabaseKey, getToken) : null;
    if (client) {
      const live = createSupabaseRepository(client, { fullName, email });
      return { repo: live as ClinicRepository, sandbox: null };
    }
    const local = createSandboxRepository({
      seed: buildMobileDemo,
      storage: phoneStorage,
      storageKey: SANDBOX_KEY,
      clinicName,
      role: requestedRole,
    });
    return { repo: local as ClinicRepository, sandbox: local };
  }, [clinicName, email, fullName, getToken, requestedRole]);

  const [blank] = useState(() => buildEmptySandboxSnapshot(clinicName, requestedRole));
  const [snapshot, setSnapshot] = useState(blank);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = useCallback(
    () =>
      repo
        .loadAll()
        .then((result) => {
          if (result.ok) setSnapshot(result.data);
          setLoadError(
            result.ok ? null
              : result.code === "CLINIC_SETUP_NEEDED" ? "Set up your clinic on the Saarthi website first, then pull down to refresh."
              : result.error,
          );
        })
        .catch(() => setLoadError("Could not load the clinic. Check your internet connection."))
        .finally(() => setLoading(false)),
    [repo],
  );

  const refresh = useCallback(async () => {
    setLoading(true);
    await load();
  }, [load]);

  // Another person may have changed the clinic while this phone was in a pocket.
  useEffect(() => {
    void load();
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") void load();
    });
    return () => sub.remove();
  }, [load]);

  const { role, isOwner, isDoctor } = snapshot.workspace;
  const actor = useMemo<ActorContext>(() => ({ id, name: fullName, role, isOwner, isDoctor }), [fullName, id, isDoctor, isOwner, role]);

  const run = useCallback<Clinic["run"]>(
    async (action) => {
      try {
        const result = await action(repo, actor);
        if (result.ok) await load();
        return result;
      } catch {
        return { ok: false, error: "That did not go through. Check your connection and try again." };
      }
    },
    [actor, load, repo],
  );

  const value = useMemo<Clinic>(
    () => ({
      ...snapshot,
      mode: sandbox ? "sandbox" : "supabase",
      actor,
      loading,
      loadError,
      refresh,
      run,
      resetDemo: sandbox ? () => setSnapshot(sandbox.resetDemo()) : undefined,
    }),
    [actor, loadError, loading, refresh, run, sandbox, snapshot],
  );
  return (
    <ClinicContext.Provider value={value}>
      {snapshot === blank ? waiting(loadError, () => void refresh(), loading) : children}
    </ClinicContext.Provider>
  );
}
