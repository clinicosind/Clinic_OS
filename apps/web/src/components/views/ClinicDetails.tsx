"use client";

import { useState } from "react";
import { T, useLanguage } from "@/src/lib/i18n";
import { useClinicStore } from "@/src/lib/store/ClinicStoreProvider";
import { useToast } from "@/src/components/ui/Primitives";

/** The clinic's name, and the owner's own choice to sign notes as a doctor. */
export function ClinicDetails() {
  const { workspace, printDetails, savePrintDetails, renameClinic, setOwnerIsDoctor } = useClinicStore();
  const { pushToast } = useToast();
  const { t } = useLanguage();
  const [saving, setSaving] = useState(false);

  async function save(action: () => Promise<{ ok: true } | { ok: false; error: string }>, done: string) {
    setSaving(true);
    const res = await action();
    setSaving(false);
    pushToast(res.ok ? t(done) : res.error, res.ok ? "success" : "error");
  }

  return (
    <section className="panel staff-invitations">
      <h2><T>Your clinic</T></h2>
      <form
        className="invite-form clinic-name"
        onSubmit={(event) => {
          event.preventDefault();
          const name = String(new FormData(event.currentTarget).get("clinicName") ?? "");
          void save(() => renameClinic(name), "Clinic name saved.");
        }}
      >
        <label>
          <span><T>Clinic name</T></span>
          <input name="clinicName" required minLength={2} maxLength={100} defaultValue={workspace.clinicName} />
        </label>
        <button className="secondary-button" type="submit" disabled={saving}><T>Save name</T></button>
      </form>
      <form
        className="patient-form-grid print-details"
        onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          const text = (name: string) => String(form.get(name) ?? "");
          void save(() => savePrintDetails({ address: text("address"), phone: text("phone"), upiId: text("upiId") }), "Details saved.");
        }}
      >
        <label className="wide">
          <span><T>Clinic address, printed on bills and prescriptions</T></span>
          <input name="address" maxLength={200} defaultValue={printDetails.address} />
        </label>
        <label>
          <span><T>Clinic phone</T></span>
          <input name="phone" type="tel" maxLength={20} defaultValue={printDetails.phone} />
        </label>
        <label>
          <span><T>UPI ID where patients pay</T></span>
          <input name="upiId" autoComplete="off" placeholder="clinicname@bank" defaultValue={printDetails.upiId} />
        </label>
        <button className="secondary-button" type="submit" disabled={saving}><T>Save details</T></button>
        <small><T>Check the UPI ID with a ₹1 payment first. Every change is saved in the activity record.</T></small>
      </form>
      {workspace.isOwner && workspace.role !== "DOCTOR" && (
        <label className="owner-doctor">
          <input
            type="checkbox"
            checked={workspace.isDoctor}
            disabled={saving}
            onChange={(event) => {
              const isDoctor = event.target.checked;
              void save(() => setOwnerIsDoctor(isDoctor), isDoctor ? "You can now sign notes." : "You can no longer sign notes.");
            }}
          />
          <span>
            <strong><T>I am a doctor and I sign notes</T></strong>
            <small><T>Only you, the owner, can choose this. It is saved in the activity record, and notes already signed don’t change.</T></small>
          </span>
        </label>
      )}
    </section>
  );
}
