import { PauseAnimation } from "@/src/components/DoctorScene";
import styles from "@/app/landing.module.css";

type Visit = { row: number; length?: number; name: string; reason: string; state: string; tone?: "waiting" | "done" };

const TIMES = ["10:00", "10:20", "10:40", "11:00", "11:20", "11:40"];
const LANES: { doctor: string; about: string; visits: Visit[] }[] = [
  { doctor: "Dr Suresh", about: "General medicine, on time", visits: [
    { row: 1, name: "Dhanpal", reason: "Fever", state: "Seen", tone: "done" },
    { row: 2, name: "Ramesh", reason: "New patient", state: "Checked in" },
    { row: 4, length: 2, name: "Mahesh", reason: "Procedure review", state: "Confirmed" },
  ] },
  { doctor: "Dr Rakesh", about: "Bones and joints, on time", visits: [
    { row: 1, length: 2, name: "Mahesh", reason: "Knee pain", state: "With doctor" },
    { row: 3, name: "Dhanpal", reason: "New patient", state: "To approve", tone: "waiting" },
    { row: 5, name: "Ramesh", reason: "Follow-up", state: "Confirmed" },
  ] },
  { doctor: "Dr Dharmesh", about: "Children, running late", visits: [
    { row: 2, name: "Ramesh", reason: "Allergy check", state: "Confirmed" },
    { row: 3, name: "Mahesh", reason: "Follow-up", state: "Confirmed" },
    { row: 5, length: 2, name: "Dhanpal", reason: "New patient", state: "Confirmed" },
  ] },
];

/** A made-up morning, laid out as the app's calendar lays it out. */
export function ClinicDayPicture() {
  return (
    <figure className={styles.day}>
      <div role="img" className={styles.dayBoard}
        aria-label="Example of the clinic calendar: three doctors side by side from 10:00 to 12:00, with one new booking at 10:40 waiting for staff approval.">
        <div className={styles.lanes} aria-hidden="true">
          <div className={styles.times}>{TIMES.map((time) => <span key={time}>{time}</span>)}</div>
          {LANES.map((lane) => (
            <div key={lane.doctor} className={styles.lane}>
              <p><strong>{lane.doctor}</strong>{lane.about}</p>
              <div>
                {lane.visits.map((visit) => (
                  <span key={visit.row} data-tone={visit.tone} style={{ gridRow: `${visit.row} / span ${visit.length ?? 1}` }}>
                    <b>{visit.name}</b> {visit.reason}
                    {visit.tone === "waiting"
                      ? <span className={styles.swap}><i>{visit.state}</i><i>Confirmed</i></span>
                      : <i>{visit.state}</i>}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
        <div className={styles.request} aria-hidden="true">
          <strong>1 booking needs your approval</strong>
          <p><b>Dhanpal</b>, new patient</p>
          <p>Dr Rakesh at 10:40, 20 minutes</p>
          <p>“Shoulder hurts when I lift my arm”</p>
          <p className={styles.free}>The time is free</p>
          <div><span>Approve</span><span>Move</span><span>Reject</span></div>
        </div>
      </div>
      <div className={styles.under}>
        <figcaption>Example morning with made-up doctors and patients</figcaption>
        <PauseAnimation />
      </div>
    </figure>
  );
}
