"use client";

import { useState } from "react";
import { nextFirstStep, type FirstStep } from "@saarthi/core/domain/first-steps";
import { canManageDoctors } from "@saarthi/core/domain/permissions";
import type { AppView } from "@saarthi/core/types";
import { NewBookingModal } from "@/src/components/views/NewBookingModal";
import { T } from "@/src/lib/i18n";
import { useClinicStore } from "@/src/lib/store/ClinicStoreProvider";

const STEPS: { step: FirstStep; label: string }[] = [
  { step: "doctor", label: "Add a doctor" },
  { step: "patient", label: "Add a patient" },
  { step: "booking", label: "Make a booking" },
];

/** The next thing to do in a new clinic. It goes away once there is a booking. */
export function FirstSteps({ onOpen }: { onOpen: (view: AppView) => void }) {
  const { actor, doctors, patients, bookings } = useClinicStore();
  const [booking, setBooking] = useState(false);
  const next = nextFirstStep({ doctors, patients, bookings });
  const closeBooking = () => setBooking(false);

  if (!next) return null;
  const at = STEPS.findIndex(({ step }) => step === next);
  const waiting = next === "doctor" && !canManageDoctors(actor.role, actor.isOwner);
  const go = () => (next === "booking" ? setBooking(true) : onOpen(next === "doctor" ? "Doctors" : "Patients"));

  return (
    <section className="panel first-steps" aria-label="Set up your clinic">
      <h2><T>Set up your clinic</T></h2>
      <ol>
        {STEPS.map(({ step, label }, i) => (
          <li key={step} data-state={i < at ? "done" : i === at ? "next" : undefined}>
            <span aria-hidden="true">{i < at ? "✓" : i + 1}</span>
            <T>{label}</T>
            {i < at && <span className="sr-only"> (done)</span>}
          </li>
        ))}
      </ol>
      {waiting
        ? <p>Ask your administrator or receptionist to add the first doctor.</p>
        : <button type="button" className="primary-button" onClick={go}><T>{STEPS[at].label}</T></button>}
      {booking && <NewBookingModal open onClose={closeBooking} />}
    </section>
  );
}
