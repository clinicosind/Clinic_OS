"use client";

import { useState } from "react";
import { formatRupees } from "@saarthi/core/domain/billing";
import { RollingNumber } from "@/src/components/RollingNumber";
import styles from "@/app/landing.module.css";

const TASKS = [
  { id: "bill", who: "Ramesh", what: "Seen at 11:20, not billed", action: "Make bill", collects: 1500 },
  { id: "session", who: "Dhanpal", what: "Physiotherapy 3 of 6, 9 days late", action: "Book", collects: 0 },
  { id: "unpaid", who: "Mahesh", what: "Bill 41 not paid, ₹800", action: "Take payment", collects: 800 },
  { id: "call", who: "Suresh", what: "Check the rash, 2 days late", action: "Called", collects: 0 },
];

/** My day in small, with made-up patients. */
export function DayDemo() {
  const [done, setDone] = useState<string[]>([]);
  const left = TASKS.length - done.length;
  const collected = TASKS.filter((t) => done.includes(t.id)).reduce((sum, t) => sum + t.collects, 0);
  return (
    <div className={styles.demo}>
      <p className={styles.demoHead} data-done={left === 0 || undefined} aria-live="polite">
        <strong>{left === 0 ? "Nothing left for today" : `${left} still to do`}</strong>
        <span>Collected <RollingNumber value={collected} format={formatRupees} /></span>
      </p>
      <ul>
        {TASKS.map((task) => {
          const finished = done.includes(task.id);
          return (
            <li key={task.id} data-done={finished || undefined}>
              <span><b>{task.who}</b><i>{task.what}</i></span>
              <button type="button" disabled={finished} onClick={() => setDone((all) => [...all, task.id])}>{finished ? "Done" : task.action}</button>
            </li>
          );
        })}
      </ul>
      {left === 0 && <button type="button" className={styles.again} onClick={() => setDone([])}>Start again</button>}
    </div>
  );
}
