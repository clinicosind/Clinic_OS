/** What a clinic says it misses. Every number is the clinic's own guess, so the answer is only as good as they are. */
export type MissedIncomeInput = {
  unbilledVisitsPerWeek: number;
  averageBill: number;
  missedSessionsPerMonth: number;
  sessionPrice: number;
  lostFollowUpsPerMonth: number;
};

export function missedIncome(input: MissedIncomeInput) {
  const safe = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0);
  const bill = safe(input.averageBill);
  const unbilled = Math.round((safe(input.unbilledVisitsPerWeek) * 52 / 12) * bill);
  const sessions = Math.round(safe(input.missedSessionsPerMonth) * safe(input.sessionPrice));
  const followUps = Math.round(safe(input.lostFollowUpsPerMonth) * bill);
  const month = unbilled + sessions + followUps;
  return { unbilled, sessions, followUps, day: Math.round((month * 12) / 365), month, year: month * 12 };
}
