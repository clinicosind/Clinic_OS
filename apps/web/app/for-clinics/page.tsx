import type { Metadata } from "next";
import Link from "next/link";
import { DayDemo } from "@/src/components/DayDemo";
import { MissedIncomeCalculator } from "@/src/components/MissedIncomeCalculator";
import { PriceBuilder } from "@/src/components/PriceBuilder";
import { SiteFrame } from "@/src/components/SiteFrame";
import styles from "@/app/landing.module.css";

const title = "For clinic owners";
const description = "Work out what your clinic misses each month, and see how Saarthi lists every visit, session and patient still open.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/for-clinics" },
  openGraph: { title, description, url: "/for-clinics", type: "website", images: ["/og.png"] },
};

/** The pitch, in the order to show it to a clinic owner: their loss, the fix, the limits, the price, the next step. */
export default function ForClinics() {
  return (
    <SiteFrame>
      <div className={styles.lead}>
        <h1>What does your clinic miss each month?</h1>
        <p>A procedure nobody billed. A patient who never came for session four. A follow-up nobody called. Move the sliders to your own numbers.</p>
      </div>
      <MissedIncomeCalculator />

      <section className={styles.myDay}>
        <div>
          <h2>Now close the day</h2>
          <p>My day takes your calendar and lists what is still open. Reception, doctors and the owner each see their own work first. Press the buttons until nothing is left.</p>
          <p>These patients are made up.</p>
        </div>
        <DayDemo />
      </section>

      <div className={styles.sections}>
        <section>
          <h2>What works today</h2>
          <ul>
            <li>Visits that were seen but not billed stay on the list for a week</li>
            <li>Bills with a UPI code that pays your clinic directly. We take no share.</li>
            <li>Any treatment with several sessions, such as physiotherapy, dental work or laser, with late patients listed</li>
            <li>Notes that lock when the doctor signs, and printed prescriptions</li>
            <li>Patient consent in Hindi and English, with a parent or guardian for children</li>
          </ul>
        </section>
        <section>
          <h2>What Saarthi can&apos;t do yet</h2>
          <div>
            <ul>
              <li>Send WhatsApp reminders by itself. Your staff press send.</li>
              <li>Make GST tax invoices, or manage a pharmacy or stock</li>
              <li>Run a hospital ward: no admissions, beds or lab</li>
            <li>Store scans and reports, or draw tooth and growth charts</li>
            <li>Write notes from speech</li>
              <li>Keep before and after photos</li>
            </ul>
            <p>If you need one of these today, another product will suit you better.</p>
          </div>
        </section>
        <section>
          <h2>If you join early</h2>
          <div>
            <p>Saarthi is not ready for real patients. The legal and security checks have to finish first. Until then, you can try every screen with made-up patients.</p>
            <ul>
              <li>We learn how your clinic runs before we set anything up</li>
              <li>You tell us what is missing, and we build for the first clinics first</li>
              <li>You see the final price before you decide</li>
            </ul>
          </div>
        </section>
      </div>

      <PriceBuilder />
      <div className={styles.closing}>
        <h2>Want to see it with your own day?</h2>
        <div className={styles.actions}>
          <Link className={styles.primary} href="/#waitlist">Join the waiting list</Link>
          <Link className={styles.ghost} href="/app">Try it with made-up patients</Link>
        </div>
      </div>
    </SiteFrame>
  );
}
