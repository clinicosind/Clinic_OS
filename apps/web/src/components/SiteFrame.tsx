import Link from "next/link";
import styles from "@/app/landing.module.css";
import { FOOTER_LINKS, HEADER_LINKS } from "@/src/lib/site-pages";

export function SiteFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className={styles.page}>
      <header className={styles.top}>
        <Link href="/" className="auth-brand" aria-label="Saarthi Clinic OS home">
          <span className="auth-brand-mark"><i /></span>
          <span><strong>Saarthi</strong><small>CLINIC OS</small></span>
        </Link>
        <nav aria-label="Main">
          {HEADER_LINKS.map((link) => <Link key={link.href} href={link.href}>{link.label}</Link>)}
          <Link href="/app">Log in</Link>
        </nav>
      </header>
      <main>{children}</main>
      <footer className={styles.foot}>
        <p><strong>Saarthi Clinic OS</strong>For clinics in India</p>
        {FOOTER_LINKS.map((group) => (
          <nav key={group.heading} aria-label={group.heading}>
            <strong>{group.heading}</strong>
            {group.links.map((link) => <a key={link.href} href={link.href}>{link.label}</a>)}
          </nav>
        ))}
      </footer>
    </div>
  );
}
