"use client";

import { useState } from "react";
import { billProblem, billTotal, formatRupees, PAYMENT_METHODS } from "@saarthi/core/domain/billing";
import { canCancelBills } from "@saarthi/core/domain/permissions";
import { BillSheet } from "@/src/components/PrintSheets";
import { Modal, useToast } from "@/src/components/ui/Primitives";
import { T, useLanguage } from "@/src/lib/i18n";
import { useClinicStore } from "@/src/lib/store/ClinicStoreProvider";

type Line = { key: number; label: string; amount: string };

/** Makes a bill, for a visit or on its own. A treatment billed before fills in its last price. */
export function NewBillModal({ patientId, bookingId = null, onClose, onSaved }: {
  patientId?: string; bookingId?: string | null; onClose: () => void; onSaved: (billId: string) => void;
}) {
  const { patients, bills, createBill } = useClinicStore();
  const { pushToast } = useToast();
  const { t } = useLanguage();
  const [who, setWho] = useState(patientId ?? patients[0]?.id ?? "");
  const [lines, setLines] = useState<Line[]>([{ key: 0, label: "", amount: "" }]);
  const [discount, setDiscount] = useState("");
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);

  const lastPrice = new Map<string, number>();
  for (const bill of bills) if (bill.state !== "CANCELLED") for (const i of bill.items) if (!lastPrice.has(i.label)) lastPrice.set(i.label, i.amount);
  // An empty box must not become a free treatment, so it stays "not a number" and is refused.
  const items = lines.map((l) => ({ label: l.label, amount: l.amount.trim() === "" ? NaN : Number(l.amount) }));
  const off = discount.trim() === "" ? 0 : Number(discount);
  const total = billTotal(items, off);

  const edit = (key: number, change: Partial<Line>) => setLines((all) => all.map((l) => (l.key === key ? { ...l, ...change } : l)));

  async function save(input: { items: { label: string; amount: number }[]; discount: number }) {
    const wrong = billProblem(input.items, input.discount);
    setProblem(wrong ?? "");
    if (wrong) return;
    setBusy(true);
    const res = await createBill({ patientId: who, bookingId, ...input });
    setBusy(false);
    if (!res.ok) return setProblem(res.error);
    pushToast(t("Bill saved."), "success");
    onSaved(res.data.state === "UNPAID" ? res.data.id : "");
  }

  return (
    <Modal open onClose={onClose} title={t("New bill")}>
      <form className="booking-modal-form" onSubmit={(event) => { event.preventDefault(); void save({ items, discount: off }); }}>
        {patientId ? <p><strong>{patients.find((p) => p.id === patientId)?.fullName}</strong></p> : (
          <label>
            <span><T>Patient</T></span>
            <select value={who} onChange={(event) => setWho(event.target.value)}>
              {patients.map((p) => <option key={p.id} value={p.id}>{p.fullName} · {p.phoneE164}</option>)}
            </select>
          </label>
        )}
        <datalist id="bill-items">{[...lastPrice.keys()].map((label) => <option key={label} value={label} />)}</datalist>
        {lines.map((line) => (
          <div className="bill-line" key={line.key}>
            <label>
              <span><T>Treatment or item</T></span>
              <input list="bill-items" maxLength={80} value={line.label} onChange={(event) => {
                const label = event.target.value;
                const known = lastPrice.get(label);
                edit(line.key, known !== undefined && !line.amount ? { label, amount: String(known) } : { label });
              }} />
            </label>
            <label>
              <span><T>Amount (₹)</T></span>
              <input inputMode="numeric" value={line.amount} onChange={(event) => edit(line.key, { amount: event.target.value })} />
            </label>
            {lines.length > 1 && <button type="button" className="pill-button" onClick={() => setLines((all) => all.filter((l) => l.key !== line.key))}><T>Remove</T></button>}
          </div>
        ))}
        <div><button type="button" className="secondary-button" disabled={lines.length >= 20} onClick={() => setLines((all) => [...all, { key: all[all.length - 1].key + 1, label: "", amount: "" }])}><T>+ Add line</T></button></div>
        <label>
          <span><T>Discount (₹)</T></span>
          <input inputMode="numeric" value={discount} onChange={(event) => setDiscount(event.target.value)} />
        </label>
        <p className="bill-total"><T>Total</T> <strong>{Number.isFinite(total) ? formatRupees(total) : "—"}</strong></p>
        {problem && <div className="auth-feedback error" role="alert">{problem}</div>}
        <div className="editor-actions">
          {bookingId && <button type="button" className="secondary-button" disabled={busy} onClick={() => void save({ items: [{ label: t("No charge"), amount: 0 }], discount: 0 })}><T>No charge for this visit</T></button>}
          <button type="submit" className="primary-button" disabled={busy || !who}><T>Save bill</T></button>
        </div>
      </form>
    </Modal>
  );
}

/** One bill: take the payment, print it, or cancel it. */
export function BillModal({ billId, onClose }: { billId: string; onClose: () => void }) {
  const { actor, bills, printDetails, markBillPaid, cancelBill } = useClinicStore();
  const { pushToast } = useToast();
  const { t } = useLanguage();
  const [busy, setBusy] = useState(false);
  const bill = bills.find((b) => b.id === billId);
  if (!bill) return null;

  async function run(action: () => Promise<{ ok: true } | { ok: false; error: string }>, done: string) {
    setBusy(true);
    const res = await action();
    setBusy(false);
    pushToast(res.ok ? t(done) : res.error, res.ok ? "success" : "error");
  }

  return (
    <Modal open onClose={onClose} title={`${t("Bill")} ${bill.billNo}`}>
      <div className="bill-view">
        <BillSheet bill={bill} />
        {bill.state === "UNPAID" && (
          <fieldset disabled={busy}>
            <legend><T>Money received by</T></legend>
            <div className="day-actions">
              {PAYMENT_METHODS.map((method) => (
                <button key={method} type="button" className="primary-button" onClick={() => void run(() => markBillPaid(bill.id, method), "Payment saved.")}>
                  <T>{method === "CASH" ? "Cash" : method === "CARD" ? "Card" : "UPI"}</T>
                </button>
              ))}
            </div>
            <small>{printDetails.upiId
              ? t("Saarthi can't see if the money arrived. Check your own UPI app before you mark it paid.")
              : t("Add your UPI ID in Doctors, under Your clinic, to show a payment code here.")}</small>
          </fieldset>
        )}
        {bill.state !== "CANCELLED" && canCancelBills(actor.role, actor.isOwner) && (
          <details>
            <summary><T>Cancel this bill</T></summary>
            <form className="booking-modal-form" onSubmit={(event) => {
              event.preventDefault();
              const reason = String(new FormData(event.currentTarget).get("reason"));
              void run(() => cancelBill(bill.id, reason), "Bill cancelled.");
            }}>
              <label><span><T>Why is it cancelled?</T></span><input name="reason" required minLength={3} maxLength={200} /></label>
              <button type="submit" className="secondary-button" disabled={busy}><T>Cancel this bill</T></button>
            </form>
          </details>
        )}
      </div>
    </Modal>
  );
}
