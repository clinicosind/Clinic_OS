"use client";

import { useState } from "react";
import { useAuth } from "@/src/components/AuthGate";
import { AuthScreen } from "@/src/components/AuthScreen";
import type { CreateClinicInput } from "@saarthi/core/store/clinic-repository";
import type { ActionResult } from "@saarthi/core/types";

/** Shown once, to someone who belongs to no clinic and has no invitation. */
export function ClinicSetup({ onCreate, onCheckAgain }: {
  onCreate: (input: CreateClinicInput) => Promise<ActionResult<unknown>>;
  onCheckAgain: () => Promise<void>;
}) {
  const { user, signOut } = useAuth();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSaving(true);
    setError("");
    const result = await onCreate({
      clinicName: String(form.get("clinicName") ?? ""),
      role: form.get("doctor") === "yes" ? "DOCTOR" : "ADMINISTRATOR",
    });
    if (!result.ok) {
      setError(result.error);
      setSaving(false);
    }
  }

  return (
    <AuthScreen
      title="Set up your clinic"
      text="You will be its owner. You can add doctors, patients and staff next."
    >
      <h2>About your clinic</h2>
      <form className="auth-form" onSubmit={submit}>
        <label>
          <span>Clinic name</span>
          <input name="clinicName" required minLength={2} maxLength={100} autoComplete="organization" placeholder="John Skin Clinic" />
        </label>
        <fieldset>
          <legend>Are you a doctor at this clinic?</legend>
          <label><input type="radio" name="doctor" value="yes" required /> Yes, I see patients and sign notes</label>
          <label><input type="radio" name="doctor" value="no" /> No, I run the clinic</label>
          <small>Only doctors can sign visit notes. This can&apos;t be changed here later.</small>
        </fieldset>
        {error && <p className="auth-feedback error" role="alert">{error}</p>}
        <button className="auth-submit" type="submit" disabled={saving}>{saving ? "Creating…" : "Create clinic"}</button>
      </form>
      <div className="auth-aside">
        <strong>Joining a clinic that already uses Saarthi?</strong>
        <p>Don&apos;t create a new one. Ask its administrator to invite {user.email || "your email address"}, then check again.</p>
        <div className="auth-actions">
          <button className="auth-link" type="button" onClick={() => void onCheckAgain()}>Check for an invitation</button>
          <button className="auth-link" type="button" onClick={() => void signOut()}>Sign out</button>
        </div>
      </div>
    </AuthScreen>
  );
}

export function ClinicNotOpened({ error, onRetry }: { error: string; onRetry: () => Promise<void> }) {
  const { signOut } = useAuth();
  return (
    <AuthScreen title="Your clinic didn't open" text="Nothing has been lost.">
      <h2>Please try again</h2>
      <p className="auth-intro" role="alert">{error}</p>
      <div className="auth-actions">
        <button className="auth-submit" type="button" onClick={() => void onRetry()}>Try again</button>
        <button className="auth-link" type="button" onClick={() => void signOut()}>Sign out</button>
      </div>
    </AuthScreen>
  );
}
