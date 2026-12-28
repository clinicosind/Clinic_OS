"use client";

import { SignIn, useAuth as useClerkAuth, useClerk, useSession, useUser } from "@clerk/nextjs";
import { createContext, Fragment, useCallback, useContext, useMemo } from "react";
import { accountsReady, LoginNotReady, SignInScreen } from "@/src/components/AuthScreen";
import { clerkJwtTemplateName } from "@/src/lib/clerk-config";

/** Who is signed in. Their clinic and role come only from the database. */
export type AppUser = { id: string; fullName: string; email: string };

type AppAuth = {
  user: AppUser;
  getSupabaseToken: () => Promise<string | null>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AppAuth | null>(null);

export function useAuth(): AppAuth {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside AuthGate");
  return value;
}

function SignedInGate({ children }: { children: React.ReactNode }) {
  const { isLoaded, isSignedIn } = useClerkAuth();
  const { user } = useUser();
  const { session } = useSession();
  const { signOut: clerkSignOut } = useClerk();

  const getSupabaseToken = useCallback(async () => {
    if (!session) return null;
    try {
      return await session.getToken(clerkJwtTemplateName ? { template: clerkJwtTemplateName } : undefined);
    } catch {
      return null;
    }
  }, [session]);

  const signOut = useCallback(() => clerkSignOut({ redirectUrl: "/" }), [clerkSignOut]);

  const id = user?.id;
  const email = user?.primaryEmailAddress?.emailAddress ?? "";
  const fullName = user?.fullName || user?.firstName || email.split("@")[0] || "Clinic staff";
  const value = useMemo<AppAuth | null>(
    () => (isSignedIn && id ? { user: { id, fullName, email }, getSupabaseToken, signOut } : null),
    [email, fullName, getSupabaseToken, id, isSignedIn, signOut],
  );

  if (!isLoaded) {
    return (
      <main className="auth-loading" role="status">
        <span className="auth-brand-mark"><i /></span>
        <strong>Opening Saarthi…</strong>
      </main>
    );
  }
  if (!value) {
    return (
      <SignInScreen>
        <SignIn routing="hash" signUpUrl="/sign-up" forceRedirectUrl="/app" />
      </SignInScreen>
    );
  }
  // The key drops everything on screen if a different person signs in.
  return <AuthContext.Provider value={value}><Fragment key={value.user.id}>{children}</Fragment></AuthContext.Provider>;
}

export function AuthGate({ children }: { children: React.ReactNode }) {
  return accountsReady ? <SignedInGate>{children}</SignedInGate> : <LoginNotReady />;
}
