import type { Metadata } from "next";
import { NOTICE, NOTICE_VERSION } from "@saarthi/core/domain/consent";
import { PrintButton } from "@/src/components/PrintButton";
import { PATIENT_NOTICE_URL } from "@/src/lib/site-pages";

export const metadata: Metadata = {
  title: "Notice for the front desk",
  description: "The patient notice in Hindi and English, to print and keep on the reception desk.",
  robots: { index: false },
};

/** One A4 page for the reception desk. */
export default function ConsentPoster() {
  return (
    <main className="poster">
      <h1 lang="hi">{NOTICE.hi.title}</h1>
      <ul lang="hi">{NOTICE.hi.points.map((point) => <li key={point}>{point}</li>)}</ul>
      <h2>{NOTICE.en.title}</h2>
      <ul>{NOTICE.en.points.map((point) => <li key={point}>{point}</li>)}</ul>
      <div className="poster-foot">
        {/* eslint-disable-next-line @next/next/no-img-element -- a small vector file, nothing to optimise */}
        <img src="/patient-notice-qr.svg" alt={`QR code for ${PATIENT_NOTICE_URL}`} />
        <div>
          <p lang="hi">इसे अपने फ़ोन पर पढ़ने के लिए स्कैन करें।</p>
          <p>Scan to read this on your phone: {PATIENT_NOTICE_URL.replace("https://", "")}</p>
          <p>Notice of {NOTICE_VERSION}</p>
          <PrintButton />
        </div>
      </div>
    </main>
  );
}
