import type { Metadata } from "next";
import Link from "next/link";
import { ClinicDayPicture } from "@/src/components/ClinicDayPicture";
import { DayDemo } from "@/src/components/DayDemo";
import { DoctorScene } from "@/src/components/DoctorScene";
import { SiteFrame } from "@/src/components/SiteFrame";
import { WaitlistForm } from "@/src/components/WaitlistForm";
import { ANDROID_APP_URL, INTRO_VIDEO_URL } from "@/src/lib/site-pages";
import { isSupabaseConfigured } from "@/src/lib/supabase";
import styles from "./landing.module.css";

export const metadata: Metadata = { alternates: { canonical: "/" } };

export default function LandingPage() {
  return (
    <SiteFrame>
      <section className={styles.hero}>
        <div>
          <h1>Finish the clinic day with nothing forgotten</h1>
          <p>
            Saarthi turns your calendar into one list of what is still open: visits not billed,
            treatment sessions due and patients to call. For skin and orthopaedics clinics in India.
          </p>
          <div className={styles.actions}>
            <Link className={styles.primary} href="/for-clinics">See what your clinic misses</Link>
            <a className={styles.ghost} href="#waitlist">Join the waiting list</a>
          </div>
        </div>
        <DoctorScene />
        <ClinicDayPicture />
      </section>

      <section className={styles.film} aria-label="Introduction video">
        <h2>See a clinic day in 86 seconds</h2>
        <video controls playsInline preload="none" poster="/intro-poster.jpg" width={1920} height={1080}>
          <source src={INTRO_VIDEO_URL} type="video/mp4" />
          <track kind="captions" src="/intro-captions.vtt" srcLang="en" label="English" />
          Your browser can&apos;t play this video.
        </video>
        <p>Made-up patients and example numbers. Turn on captions to watch without sound.</p>
      </section>

      <section className={styles.myDay}>
        <div>
          <h2>Try closing a day</h2>
          <p>This is My day, with made-up patients. Press the buttons until nothing is left.</p>
        </div>
        <DayDemo />
      </section>

      <section className={styles.parts} aria-label="What Saarthi does">
        <article>
          <div className={styles.clash} aria-hidden="true">
            <p><b>10:40 is taken</b>Dr Rakesh already has a visit then.</p>
            <p>Next free times</p>
            <div><span>11:00</span><span>11:40</span><span>12:00</span></div>
          </div>
          <h2>No two patients in one slot</h2>
          <p>Saarthi refuses a booking that overlaps another one for the same doctor, and suggests the next free times.</p>
        </article>
        <article>
          <div className={styles.note} aria-hidden="true">
            <p><b>Contact dermatitis</b></p>
            <p>Itchy rash on both arms for three days. Started after a new soap.</p>
            <svg className={styles.signature} viewBox="0 0 130 34">
              <path pathLength="100" d="M6 24c8-20 16-22 14-10s-12 14-6 14 12-16 16-14-6 14 0 12 8-12 12-10-4 12 2 10 8-14 12-12-2 12 4 10 10-20 14-18-8 20-2 18 10-12 14-8 4 8 10 4h22" />
            </svg>
            <p>Signed by Dr Suresh, 10:18</p>
          </div>
          <h2>Notes the doctor signs</h2>
          <p>A note can be edited until the doctor signs it. After that it is locked, and nobody can change it.</p>
        </article>
        <article>
          <ul className={styles.tasks} aria-hidden="true">
            <li data-late><b>Dhanpal</b>Check the rash<i>2 days late</i></li>
            <li><b>Ramesh</b>Knee review<i>Today</i></li>
            <li><b>Mahesh</b>Remove stitches<i>Friday</i></li>
          </ul>
          <h2>Follow-ups that stay on the list</h2>
          <p>Set the next visit while signing the note. It stays on your team&apos;s list until someone marks it done.</p>
        </article>
      </section>

      <section className={styles.get}>
        <h2>Where you can use it</h2>
        <ul>
          <li>
            <h3>Website</h3>
            <p>Works in the browser on a computer or phone. Still being tested, so use made-up patients for now.</p>
            <Link className={styles.primary} href="/app">Log in or create an account</Link>
          </li>
          <li>
            <h3>Android</h3>
            <p>A test version exists and is being tried on real phones.</p>
            {ANDROID_APP_URL ? <a className={styles.primary} href={ANDROID_APP_URL}>Download for Android</a> : <span>Coming soon</span>}
          </li>
          <li>
            <h3>iPhone</h3>
            <p>Planned, after the Android app.</p>
            <span>Coming soon</span>
          </li>
        </ul>
      </section>

      <section className={styles.waitlist} id="waitlist">
        <div>
          <h2>Join the waiting list</h2>
          <p>Tell us where your clinic is and when to reach you. We will contact you when Saarthi is ready for your patients.</p>
          <ol>
            <li>You leave your details here.</li>
            <li>We contact you at the time you choose.</li>
            <li>We help you decide if Saarthi suits your clinic.</li>
          </ol>
        </div>
        <WaitlistForm open={isSupabaseConfigured} />
      </section>
    </SiteFrame>
  );
}
