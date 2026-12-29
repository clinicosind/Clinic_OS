"use client";

import { useState } from "react";
import { formatRupees } from "@saarthi/core/domain/billing";
import { formatIstShortDate, getIstDateKey } from "@saarthi/core/domain/ist-time";
import { BillModal, NewBillModal } from "@/src/components/BillModals";
import { StatusPill } from "@/src/components/ui/Primitives";
import { T } from "@/src/lib/i18n";
import { useClinicStore } from "@/src/lib/store/ClinicStoreProvider";

const STATE = {
  UNPAID: { label: "Not paid", tone: "warning" }, PAID: { label: "Paid", tone: "active" },
  NO_CHARGE: { label: "No charge", tone: "neutral" }, CANCELLED: { label: "Cancelled", tone: "danger" },
} as const;

export function BillingView() {
  const { bills, patients } = useClinicStore();
  const [openId, setOpenId] = useState("");
  const [adding, setAdding] = useState(false);
  const today = getIstDateKey();
  const sum = (list: typeof bills) => formatRupees(list.reduce((n, b) => n + b.total, 0));
  const shown = [...bills].sort((a, b) => b.billNo - a.billNo);

  return (
    <>
      <section className="day-numbers">
        <div><strong>{sum(bills.filter((b) => b.state === "UNPAID"))}</strong><span><T>To collect</T></span></div>
        <div><strong>{sum(bills.filter((b) => b.state === "PAID" && b.paidAt && getIstDateKey(new Date(b.paidAt)) === today))}</strong><span><T>Collected today</T></span></div>
      </section>
      <article className="panel">
        <div className="panel-heading">
          <h2><T>Bills</T></h2>
          <button type="button" className="primary-button" disabled={patients.length === 0} onClick={() => setAdding(true)}><T>+ New bill</T></button>
        </div>
        {shown.length === 0 ? <div className="empty-state tall"><T>No bills yet.</T></div> : (
          <ul className="day-list">
            {shown.map((bill) => (
              <li key={bill.id}>
                <div><strong>{bill.patientName}</strong><small><T>Bill</T> {bill.billNo} · {formatIstShortDate(bill.createdAt)} · {bill.items.map((i) => i.label).join(", ")}</small></div>
                <b>{formatRupees(bill.total)}</b>
                <StatusPill tone={STATE[bill.state].tone}>{STATE[bill.state].label}</StatusPill>
                <button type="button" className="pill-button" onClick={() => setOpenId(bill.id)}><T>Open</T></button>
              </li>
            ))}
          </ul>
        )}
      </article>
      {adding && <NewBillModal onClose={() => setAdding(false)} onSaved={(id) => { setAdding(false); setOpenId(id); }} />}
      {openId && <BillModal billId={openId} onClose={() => setOpenId("")} />}
    </>
  );
}
