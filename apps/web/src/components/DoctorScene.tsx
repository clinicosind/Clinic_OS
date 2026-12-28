import styles from "@/app/landing.module.css";

const HEARTBEAT = "M0 150h96l12-14 12 14h14l12 26 20-74 18 62 10-14h246";

/** Stops every moving part of the page. Works without JavaScript. */
export function PauseAnimation() {
  return <label className={styles.pause}><input type="checkbox" /> Pause animation</label>;
}

/** A senior doctor greeting the visitor, with a heartbeat running behind. Decoration only. */
export function DoctorScene() {
  return (
    <div className={styles.doctor} aria-hidden="true">
      <svg viewBox="0 0 440 370">
        <circle cx="220" cy="196" r="158" fill="#1b2a47" />
        <path className={`${styles.beat} ${styles.beatFaint}`} d={HEARTBEAT} />
        <path className={`${styles.beat} ${styles.beatMove}`} pathLength="100" d={HEARTBEAT} />

        <g className={styles.body}>
          {/* raised arm, behind the coat */}
          <g className={styles.arm}>
            <path d="M300 262q44-6 56-66" fill="none" stroke="#e6e9ee" strokeWidth="38" strokeLinecap="round" />
            <path d="M355 194l3-16" stroke="#54dac6" strokeWidth="30" />
            <circle cx="360" cy="160" r="18" fill="#a9704a" />
            <path d="M350 152l-7-19M358 147l-2-24M367 148l4-22M374 155l10-17" stroke="#a9704a" strokeWidth="8" strokeLinecap="round" />
          </g>

          {/* coat, shirt and tie */}
          <path d="M112 370v-62q0-62 62-70l46-6 46 6q62 8 62 70v62z" fill="#fff" />
          <path d="M184 236l36 66 36-66-36-10z" fill="#bfe9e2" />
          <path d="M220 252l-9 12 5 44 4 10 4-10 5-44z" fill="#6552cb" />
          <path d="M184 236l-20 14 40 72 16 48V302zM256 236l20 14-40 72-16 48V302z" fill="#e6e9ee" />
          <path d="M148 370v-48M292 370v-48" stroke="#d5dae1" strokeWidth="3" />
          <rect x="258" y="326" width="42" height="34" rx="5" fill="#eef0f3" />
          <path d="M268 334v-14M277 334v-18" stroke="#6552cb" strokeWidth="4" strokeLinecap="round" />

          {/* head */}
          <g className={styles.head}>
            <path d="M200 200h40v34q-20 18-40 0z" fill="#955f3c" />
            <ellipse cx="172" cy="160" rx="9" ry="14" fill="#a9704a" /><ellipse cx="268" cy="160" rx="9" ry="14" fill="#a9704a" />
            <path d="M174 142q0-46 46-46t46 46v24q0 48-46 48t-46-48z" fill="#b97d55" />
            <path d="M170 150q-8-66 50-68 58 2 50 68-6-34-26-38-24 8-48 0-20 4-26 38z" fill="#2a2f3d" />
            <path d="M170 152q-3-16 1-28 6 4 6 12zM270 152q3-16-1-28-6 4-6 12z" fill="#aab2bf" />
            <path d="M188 143q12-7 22-1M230 142q10-6 22 1" stroke="#2a2f3d" strokeWidth="4" fill="none" strokeLinecap="round" />
            <circle cx="200" cy="158" r="4" fill="#1a2130" /><circle cx="240" cy="158" r="4" fill="#1a2130" />
            <g className={styles.lid}><rect x="192" y="152" width="16" height="11" fill="#b97d55" /><rect x="232" y="152" width="16" height="11" fill="#b97d55" /><path d="M193 160h14M233 160h14" stroke="#7d4d2f" strokeWidth="2.5" /></g>
            <path d="M186 158a14 13 0 1 0 28 0 14 13 0 1 0-28 0M226 158a14 13 0 1 0 28 0 14 13 0 1 0-28 0M214 156q6-4 12 0" fill="none" stroke="#14213a" strokeWidth="2.5" />
            <path d="M219 162q-5 12 3 13" stroke="#955f3c" strokeWidth="3" fill="none" strokeLinecap="round" />
            <path d="M200 186q20-14 40 0-10 3-20-1-10 4-20 1z" fill="#3a3f4d" />
            <path d="M208 193q12 9 24 0" stroke="#7d3f2f" strokeWidth="3" fill="none" strokeLinecap="round" />
          </g>

          {/* stethoscope */}
          <path d="M186 232q-12 60 18 78M254 232q14 40 0 62" fill="none" stroke="#22b6a0" strokeWidth="6" strokeLinecap="round" />
          <circle className={styles.ring} cx="206" cy="316" r="13" fill="none" stroke="#22b6a0" strokeWidth="3" />
          <circle cx="206" cy="316" r="13" fill="#0c1628" stroke="#54dac6" strokeWidth="5" />
        </g>

        {/* floating cards */}
        <g className={styles.floatA}>
          <rect x="22" y="58" width="96" height="70" rx="14" fill="#fff" />
          <path className={styles.heart} d="M70 112c-26-16-24-36-11-36 6 0 9 4 11 8 2-4 5-8 11-8 13 0 15 20-11 36z" fill="#d95767" />
        </g>
        <g className={styles.floatB}>
          <rect x="14" y="246" width="82" height="92" rx="12" fill="#f4f1eb" />
          <rect x="38" y="238" width="34" height="16" rx="6" fill="#826fe8" />
          <path d="M28 272h30M28 286h44" stroke="#aab2bf" strokeWidth="5" strokeLinecap="round" />
          <path className={styles.tick} pathLength="100" d="M36 312l11 11 24-24" fill="none" stroke="#22b6a0" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      </svg>
    </div>
  );
}
