import { ClerkProvider, useAuth as useClerkAuth, useUser } from "@clerk/expo";
import { tokenCache } from "@clerk/expo/token-cache";
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";

import { isClerkPublishableKeyValid } from "@saarthi/core/clerk-keys";
import { ALL_STAFF_ROLES } from "@saarthi/core/domain/permissions";
import type { StaffRole } from "@saarthi/core/types";
import { phoneStorage } from "./phone";
import { parseSandboxUser, type AppUser } from "./session";

const clerkKey = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY?.trim() ?? "";
/** Without a Clerk key the app is a labelled Preview Sandbox, the same as the website. */
export const hasClerk = isClerkPublishableKeyValid(clerkKey);

const SESSION_KEY = "saarthi.sandbox.session.v1";

type Auth = {
  ready: boolean;
  user: AppUser | null;
  getToken: () => Promise<string | null>;
  signOut: () => Promise<void>;
  /** Only in the Preview Sandbox: signs in, or changes role when already signed in. */
  enterSandbox?: (user: AppUser) => void;
};

const AuthContext = createContext<Auth | null>(null);

export function useAuth(): Auth {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error("useAuth must be used inside AuthProvider");
  return auth;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  if (!hasClerk) return <SandboxAuth>{children}</SandboxAuth>;
  return (
    <ClerkProvider publishableKey={clerkKey} tokenCache={tokenCache}>
      <ClerkAuth>{children}</ClerkAuth>
    </ClerkProvider>
  );
}

function ClerkAuth({ children }: { children: ReactNode }) {
  const { isLoaded, isSignedIn, getToken, signOut } = useClerkAuth();
  const { user } = useUser();
  const getSafeToken = useCallback(() => getToken().catch(() => null), [getToken]);

  const value = useMemo<Auth>(() => {
    let appUser: AppUser | null = null;
    if (isSignedIn && user) {
      // Only a request: the database decides the real role from the clinic's membership list.
      const asked = String(user.publicMetadata?.role ?? user.unsafeMetadata?.requestedRole ?? "");
      const email = user.primaryEmailAddress?.emailAddress ?? "";
      appUser = {
        id: user.id,
        fullName: user.fullName || user.firstName || email.split("@")[0] || "Clinic staff",
        email,
        requestedRole: ALL_STAFF_ROLES.includes(asked as StaffRole)
          ? (asked as StaffRole)
          : "ADMINISTRATOR",
        clinicName: String(user.unsafeMetadata?.clinicName ?? "Saarthi Clinic"),
      };
    }
    return {
      ready: isLoaded,
      user: appUser,
      getToken: getSafeToken,
      signOut: () => signOut(),
    };
  }, [getSafeToken, isLoaded, isSignedIn, signOut, user]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

function readSession(): AppUser | null {
  try {
    return parseSandboxUser(phoneStorage.getItem(SESSION_KEY));
  } catch {
    return null;
  }
}

function SandboxAuth({ children }: { children: ReactNode }) {
  const [user, setUser] = useState(readSession);

  const enterSandbox = useCallback((next: AppUser) => {
    phoneStorage.setItem(SESSION_KEY, JSON.stringify(next));
    setUser(next);
  }, []);
  const signOut = useCallback(async () => {
    phoneStorage.removeItem(SESSION_KEY);
    setUser(null);
  }, []);

  const value = useMemo<Auth>(
    () => ({ ready: true, user, getToken: async () => null, signOut, enterSandbox }),
    [enterSandbox, signOut, user],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
