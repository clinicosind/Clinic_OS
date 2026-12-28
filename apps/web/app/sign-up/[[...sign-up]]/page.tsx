import type { Metadata } from "next";
import { SignUp } from "@clerk/nextjs";
import { accountsReady, LoginNotReady, SignUpScreen } from "@/src/components/AuthScreen";

export const metadata: Metadata = { title: "Create your account" };

export default function SignUpPage() {
  if (!accountsReady) return <LoginNotReady />;
  return <SignUpScreen><SignUp path="/sign-up" routing="path" signInUrl="/sign-in" /></SignUpScreen>;
}
