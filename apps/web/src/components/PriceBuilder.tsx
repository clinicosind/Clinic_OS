"use client";

import { useState } from "react";
import { formatRupees } from "@saarthi/core/domain/billing";
import { RollingNumber } from "@/src/components/RollingNumber";
import { fill } from "@/src/components/slider";
import styles from "@/app/landing.module.css";
import { examplePrice } from "@/src/lib/example-price";

export function PriceBuilder() {
  const [doctors, setDoctors] = useState(2);
  const [yearly, setYearly] = useState(false);
  const price = examplePrice(doctors);
  return (
    <section className={styles.tool} aria-label="Example price for your clinic">
      <div className={styles.toolInputs}>
        <label>
          <span>Doctors in your clinic: <b>{doctors}</b></span>
          <input type="range" min={1} max={10} value={doctors} style={fill(doctors, 1, 10)} onChange={(event) => setDoctors(Number(event.target.value))} />
        </label>
        <label className={styles.check}>
          <input type="checkbox" checked={yearly} onChange={(event) => setYearly(event.target.checked)} />
          <span>Pay once a year</span>
        </label>
      </div>
      <div className={styles.answer} aria-live="polite">
        <p>Example price</p>
        <strong><RollingNumber value={yearly ? price.year : price.month} format={formatRupees} /></strong>
        <p>{yearly ? "a year" : "a month"}, before tax. Reception and other staff are included.</p>
        <p>This price is not final, and nobody can pay yet. Tell us what would be fair for your clinic.</p>
      </div>
    </section>
  );
}
