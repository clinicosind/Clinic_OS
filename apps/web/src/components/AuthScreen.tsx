import Link from "next/link";
import { isClerkClientConfigured } from "@/src/lib/clerk-config";
import { isSupabaseConfigured } from "@/src/lib/supabase";

/** Clinic accounts need both sign-in and the database. */
export const accountsReady = isClerkClientConfigured && isSupabaseConfigured;

function Brand() {
  return (
    <Link href="/" className="auth-brand" aria-label="Saarthi Clinic OS home">
      <span className="auth-brand-mark"><i /></span>
      <span><strong>Saarthi</strong><small>CLINIC OS</small></span>
    </Link>
  );
}

/** The two-part screen used for signing in, signing up and setting up a clinic. */
export function AuthScreen({ title, text, points, children }: {
  title: string;
  text: string;
  points?: string[];
  children: React.ReactNode;
}) {
  return (
    <main className="auth-shell">
      <section className="auth-story">
        <Brand />
        <div>
          <h1>{title}</h1>
          <p>{text}</p>
          {points && <ul>{points.map((point) => <li key={point}>{point}</li>)}</ul>}
        </div>
        <small>Early version. Please use made-up patients, not real ones.</small>
      </section>
      <section className="auth-panel"><div className="auth-form-wrap">{children}</div></section>
    </main>
  );
}

export function SignInScreen({ children }: { children: React.ReactNode }) {
  return (
    <AuthScreen
      title="Log in to your clinic"
      text="See today's appointments, approve bookings and finish your notes."
      points={["Use the email address you signed up with", "Forgot your password? Enter your email, then choose the reset option"]}
    >
      {children}
    </AuthScreen>
  );
}

export function SignUpScreen({ children }: { children: React.ReactNode }) {
  return (
    <AuthScreen
      title="Create your account"
      text="You need an account whether you are starting a clinic or joining one."
      points={["Starting a clinic: you name it in the next step", "Joining a clinic: sign up with the email address it invited"]}
    >
      {children}
    </AuthScreen>
  );
}

export function LoginNotReady() {
  return (
    <AuthScreen title="Login isn't set up yet" text="Clinic accounts are not open on this website yet.">
      <h2>What you can do now</h2>
      <p className="auth-intro">Join the waiting list and we will contact you when your clinic can start.</p>
      <div className="auth-actions">
        <Link className="auth-submit" href="/#waitlist">Join the waiting list</Link>
        <Link className="auth-link" href="/">Go to the home page</Link>
      </div>
    </AuthScreen>
  );
}
