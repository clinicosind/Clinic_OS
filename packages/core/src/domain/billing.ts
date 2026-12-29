import type { Bill, BillItem } from "../types.ts";

export const PAYMENT_METHODS = ["CASH", "UPI", "CARD"] as const;

export const formatRupees = (amount: number) => `₹${Math.round(amount).toLocaleString("en-IN")}`;

export const billTotal = (items: readonly BillItem[], discount = 0) =>
  items.reduce((sum, item) => sum + item.amount, 0) - discount;

const wholeRupees = (n: number) => Number.isInteger(n) && n >= 0;

/** What to fix before saving, or null. The database checks the same things again. */
export function billProblem(items: readonly BillItem[], discount: number): string | null {
  if (items.length < 1 || items.length > 20) return "A bill needs 1 to 20 lines.";
  if (items.some((i) => !i.label.trim() || i.label.trim().length > 80)) return "Give each line a name of up to 80 letters.";
  if (items.some((i) => !wholeRupees(i.amount) || i.amount > 9_999_999)) return "Enter each amount in whole rupees, up to 99,99,999.";
  if (!wholeRupees(discount) || billTotal(items, discount) < 0) return "The discount can't be more than the bill.";
  return null;
}

export const isUpiId = (value: string) => /^[A-Za-z0-9._-]{2,100}@[A-Za-z][A-Za-z0-9]{1,63}$/.test(value);

/** Opens the patient's own UPI app with the clinic and amount filled in. Saarthi never touches the money or hears that it arrived. */
export function upiLink(clinic: { name: string; upiId: string }, bill: Pick<Bill, "total" | "billNo">): string | null {
  if (!isUpiId(clinic.upiId) || bill.total <= 0) return null;
  const part = (text: string) => encodeURIComponent(text);
  return `upi://pay?pa=${clinic.upiId}&pn=${part(clinic.name)}&am=${bill.total}.00&cu=INR&tn=${part(`Bill ${bill.billNo}`)}`;
}
