import type { Metadata } from "next";
import Link from "next/link";
import { SiteFrame } from "@/src/components/SiteFrame";
import styles from "./landing.module.css";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <SiteFrame>
      <div className={styles.lead}>
        <h1>Page not found</h1>
        <p>This address doesn&apos;t lead anywhere. It may have moved or been typed wrongly.</p>
        <p className={styles.links}><Link href="/">Go to the home page</Link><Link href="/contact">Contact us</Link></p>
      </div>
    </SiteFrame>
  );
}
