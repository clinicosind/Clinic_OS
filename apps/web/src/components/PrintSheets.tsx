"use client";

import { createPortal } from "react-dom";
import qrcode from "qrcode-generator";
import { formatRupees, upiLink } from "@saarthi/core/domain/billing";
import { formatIstFullDate, formatIstTime } from "@saarthi/core/domain/ist-time";
import type { Bill, ConsultationNote } from "@saarthi/core/types";
import { Modal } from "@/src/components/ui/Primitives";
import { T, useLanguage } from "@/src/lib/i18n";
import { useClinicStore } from "@/src/lib/store/ClinicStoreProvider";

/** Shows a page on screen, and prints that page alone: the copy at the end of <body> is the only thing on paper. */
export function PrintableSheet({ children }: { children: React.ReactNode }) {
  return (
    <>
      <div className="sheet">{children}</div>
      {createPortal(<div className="print-root"><div className="sheet">{children}</div></div>, document.body)}
      <button type="button" className="secondary-button" onClick={() => window.print()}><T>Print</T></button>
    </>
  );
}

function ClinicHead() {
  const { workspace, printDetails } = useClinicStore();
  return (
    <header>
      <strong>{workspace.clinicName}</strong>
      {printDetails.address && <span>{printDetails.address}</span>}
      {printDetails.phone && <span>{printDetails.phone}</span>}
    </header>
  );
}

/** Drawn in the browser, so the clinic's UPI ID and the amount are sent to nobody. */
export function UpiCode({ link }: { link: string }) {
  const qr = qrcode(0, "M");
  qr.addData(link);
  qr.make();
  const size = qr.getModuleCount();
  let path = "";
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (qr.isDark(y, x)) path += `M${x} ${y}h1v1h-1z`;
  return (
    <svg className="upi-code" viewBox={`-4 -4 ${size + 8} ${size + 8}`} role="img" aria-label="UPI payment QR code" shapeRendering="crispEdges">
      <path fill="#fff" d={`M-4 -4h${size + 8}v${size + 8}h-${size + 8}z`} />
      <path fill="#000" d={path} />
    </svg>
  );
}

export function BillSheet({ bill }: { bill: Bill }) {
  const { workspace, printDetails } = useClinicStore();
  const link = bill.state === "UNPAID" ? upiLink({ name: workspace.clinicName, upiId: printDetails.upiId }, bill) : null;
  return (
    <PrintableSheet>
      <ClinicHead />
      <p><strong><T>Bill</T> {bill.billNo}</strong> · {formatIstFullDate(bill.createdAt)} · {bill.patientName}</p>
      <table>
        <tbody>
          {bill.items.map((item, i) => <tr key={i}><td>{item.label}</td><td>{formatRupees(item.amount)}</td></tr>)}
          {bill.discount > 0 && <tr><td><T>Discount (₹)</T></td><td>−{formatRupees(bill.discount)}</td></tr>}
          <tr><th scope="row"><T>Total</T></th><th>{formatRupees(bill.total)}</th></tr>
        </tbody>
      </table>
      <p>
        <strong>
          {bill.state === "PAID" && <><T>Paid</T> · <T>{bill.paidBy === "CASH" ? "Cash" : bill.paidBy === "CARD" ? "Card" : "UPI"}</T></>}
          {bill.state === "UNPAID" && <T>Not paid</T>}
          {bill.state === "NO_CHARGE" && <T>No charge</T>}
          {bill.state === "CANCELLED" && <><T>Cancelled</T>: {bill.cancelReason}</>}
        </strong>
        {bill.paidAt && ` · ${formatIstFullDate(bill.paidAt)}, ${formatIstTime(bill.paidAt)}`}
      </p>
      {link && <figure><UpiCode link={link} /><figcaption><T>Scan to pay the clinic</T><br />{printDetails.upiId}</figcaption></figure>}
      <small><T>This is a simple bill, not a GST tax invoice.</T></small>
    </PrintableSheet>
  );
}

export function PrescriptionSheet({ note, onClose }: { note: ConsultationNote; onClose: () => void }) {
  const { patients } = useClinicStore();
  const { t } = useLanguage();
  const patient = patients.find((p) => p.id === note.patientId);
  return (
    <Modal open onClose={onClose} title={note.patientName} wide>
      <PrintableSheet>
        <ClinicHead />
        <p>
          <strong><T>Prescription for</T> {note.patientName}</strong>
          {patient && ` · ${patient.age ?? "—"} · ${patient.sex}`}
          {note.approvedAt && ` · ${formatIstFullDate(note.approvedAt)}`}
        </p>
        {patient && <p><T>Allergies</T>: {patient.allergies}</p>}
        {note.workingDiagnosis && <p>{note.workingDiagnosis}</p>}
        <table>
          <tbody>
            {note.prescription.map((rx) => (
              <tr key={rx.id}><td><strong>{rx.medicine}</strong></td><td>{rx.instruction}</td><td>{rx.duration}</td></tr>
            ))}
          </tbody>
        </table>
        {note.followUpDate && <p><T>Follow-up</T>: {formatIstFullDate(note.followUpDate)}</p>}
        <div className="sheet-sign">
          <p>{note.authorName}</p>
          <p>{t("Doctor's registration number")}: ____________________</p>
          <p><T>Signature</T>: ____________________</p>
        </div>
      </PrintableSheet>
    </Modal>
  );
}
