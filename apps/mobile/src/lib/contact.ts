/** Example numbers may belong to real people, so the sandbox never dials. */
export function dialUrl(phone: string, mode: "supabase" | "sandbox"): string | null {
  return mode === "sandbox" ? null : `tel:${phone}`;
}
