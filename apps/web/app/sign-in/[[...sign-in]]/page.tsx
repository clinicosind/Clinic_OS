import type { Metadata } from "next";
import { SignIn } from "@clerk/nextjs";
import { accountsReady, LoginNotReady, SignInScreen } from "@/src/components/AuthScreen";

export const metadata: Metadata = { title: "Log in" };

export default function SignInPage() {
  if (!accountsReady) return <LoginNotReady />;
  return <SignInScreen><SignIn path="/sign-in" routing="path" signUpUrl="/sign-up" /></SignInScreen>;
}
