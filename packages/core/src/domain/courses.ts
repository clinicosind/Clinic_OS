import type { TreatmentCourse } from "../types.ts";
import { addDaysToIstDate } from "./ist-time.ts";

export type CourseInput = Pick<TreatmentCourse, "patientId" | "name" | "totalSessions" | "gapDays" | "startsOn">;

/** The day the next session is due, or null when the course has ended. */
export function nextSessionOn(course: TreatmentCourse): string | null {
  if (course.state !== "ACTIVE") return null;
  return course.lastSessionOn ? addDaysToIstDate(course.lastSessionOn, course.gapDays) : course.startsOn;
}

export function courseProblem(input: CourseInput): string | null {
  const between = (n: number, max: number) => Number.isInteger(n) && n >= 1 && n <= max;
  if (input.name.trim().length < 2 || input.name.trim().length > 80) return "Enter the treatment, such as Laser or Physiotherapy.";
  if (!between(input.totalSessions, 60)) return "Enter 1 to 60 sessions.";
  if (!between(input.gapDays, 365)) return "Enter 1 to 365 days between sessions.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.startsOn)) return "Choose the date of the first session.";
  return null;
}
