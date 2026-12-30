"use client";

import { useState } from "react";
import { formatRupees } from "@saarthi/core/domain/billing";
import { missedIncome, type MissedIncomeInput } from "@saarthi/core/domain/missed-income";
import { RollingNumber } from "@/src/components/RollingNumber";
import { fill } from "@/src/components/slider";
import styles from "@/app/landing.module.css";

const QUESTIONS: { key: keyof MissedIncomeInput; label: string; max: number; step: number; money?: boolean }[] = [
  { key: "unbilledVisitsPerWeek", label: "Visits or procedures nobody bills, each week", max: 30, step: 1 },
  { key: "averageBill", label: "Your average bill", max: 5000, step: 100, money: true },
  { key: "missedSessionsPerMonth", label: "Treatment sessions patients miss, each month", max: 60, step: 1 },
  { key: "sessionPrice", label: "Price of one session", max: 10000, step: 250, money: true },
  { key: "lostFollowUpsPerMonth", label: "Follow-up patients who never come back, each month", max: 100, step: 1 },
];

/** Starts at zero, so the total is the clinic's own and not a number we made up. Nothing typed here leaves the page. */
export function MissedIncomeCalculator() {
  const [input, setInput] = useState<MissedIncomeInput>({
    unbilledVisitsPerWeek: 0, averageBill: 0, missedSessionsPerMonth: 0, sessionPrice: 0, lostFollowUpsPerMonth: 0,
  });
  const lost = missedIncome(input);
  return (
    <section className={styles.tool} aria-label="What your clinic misses">
      <div className={styles.toolInputs}>
        {QUESTIONS.map(({ key, label, max, step, money }) => (
          <label key={key}>
            <span>{label}: <b>{money ? formatRupees(input[key]) : input[key]}</b></span>
            <input type="range" min={0} max={max} step={step} value={input[key]} style={fill(input[key], 0, max)}
              onChange={(event) => setInput({ ...input, [key]: Number(event.target.value) })} />
          </label>
        ))}
      </div>
      <div className={styles.answer} aria-live="polite">
        <p>By your own numbers, your clinic misses</p>
        <strong><RollingNumber value={lost.month} format={formatRupees} /></strong>
        <p>a month. That is about {formatRupees(lost.day)} every day, or {formatRupees(lost.year)} a year.</p>
        <ul>
          <li>Never billed: {formatRupees(lost.unbilled)}</li>
          <li>Missed sessions: {formatRupees(lost.sessions)}</li>
          <li>Lost follow-ups: {formatRupees(lost.followUps)}</li>
        </ul>
        <p>Saarthi shows you these patients. It can&apos;t promise how many will come back or pay. Nothing you enter is saved or sent.</p>
      </div>
    </section>
  );
}
