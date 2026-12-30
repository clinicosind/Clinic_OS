import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

import { ANDROID_APP_URL, FOOTER_LINKS, GRIEVANCE_OFFICER, HEADER_LINKS, PATIENT_NOTICE_URL, SITE_PAGES } from "../apps/web/src/lib/site-pages.ts";

const root = path.resolve(import.meta.dirname, "..");
const textOf = (slug: string) => JSON.stringify(SITE_PAGES.find((p) => p.slug === slug));

test("every page a production website needs exists and is in the footer", () => {
  const needed = ["product", "features", "pricing", "roadmap", "faq", "about", "contact", "privacy", "terms", "patient-notice", "companies-we-use"];
  assert.deepEqual(SITE_PAGES.map((p) => p.slug).sort(), [...needed].sort());
  const footer = FOOTER_LINKS.flatMap((group) => group.links.map((link) => link.href));
  for (const slug of needed) assert.ok(footer.includes(`/${slug}`), `/${slug} missing from footer`);
});

test("each page has its own title, a usable description and some content", () => {
  assert.equal(new Set(SITE_PAGES.map((p) => p.title)).size, SITE_PAGES.length);
  assert.equal(new Set(SITE_PAGES.map((p) => p.description)).size, SITE_PAGES.length);
  for (const page of SITE_PAGES) {
    assert.ok(page.description.length >= 70 && page.description.length <= 160, `${page.slug}: ${page.description.length}`);
    assert.ok(page.sections.length >= 2, page.slug);
  }
});

test("links inside the website lead to pages that exist", () => {
  const known = new Set(["/", "/app", "/#waitlist", "/for-clinics", ...SITE_PAGES.map((p) => `/${p.slug}`)]);
  const links = [
    ...HEADER_LINKS, ...FOOTER_LINKS.flatMap((g) => g.links),
    ...SITE_PAGES.flatMap((p) => p.sections.flatMap((s) => s.links ?? [])),
  ];
  for (const { href } of links) if (!/^(https:|mailto:)/.test(href)) assert.ok(known.has(href), href);
});

test("the privacy policy names everything the waiting list saves and every service that handles it", () => {
  const policy = (textOf("privacy") + textOf("companies-we-use")).toLowerCase();
  for (const item of ["name", "phone number", "email", "city or region", "pin code", "best time to contact"]) {
    assert.ok(policy.includes(item), item);
  }
  for (const service of ["supabase", "clerk", "vercel", "mumbai"]) assert.ok(policy.includes(service), service);
  // A new column on the waiting list must be added to the policy too.
  const sql = fs.readFileSync(path.join(root, "supabase", "migrations", "202612280002_waitlist.sql"), "utf8");
  assert.match(sql, /grant insert \(name, phone, email, region, pin_code, contact_time\)/);
  for (const slug of ["privacy", "terms"]) assert.ok(SITE_PAGES.find((p) => p.slug === slug)?.updated, slug);
});

test("pages don't sell what isn't built", () => {
  assert.doesNotMatch(textOf("features"), /\bsms\b|\bvoice\b|\bAI\b|video/i);
  assert.match(textOf("features"), /WhatsApp with a message ready[^"]*Your staff send it/);
  assert.match(textOf("features"), /not GST tax invoices/);
  assert.match(textOf("pricing"), /not set/i);
  const builder = fs.readFileSync(path.join(root, "apps", "web", "src", "components", "PriceBuilder.tsx"), "utf8");
  assert.match(builder, /Example price/);
  assert.match(builder, /not final/);
  assert.doesNotMatch(textOf("pricing"), /₹\s*\d/);
});

test("pages describe real accounts and still advise against real patients", () => {
  assert.doesNotMatch(JSON.stringify(SITE_PAGES), /\bdemo\b|sandbox|stays in your (own )?browser/i);
  for (const slug of ["faq", "about", "privacy", "terms"]) assert.match(textOf(slug), /real patient/i, slug);
  assert.match(textOf("faq"), /database in Mumbai/);
});

test("Android stays 'Coming soon' until its download link is filled in, and nothing says it doesn't exist", () => {
  const landing = fs.readFileSync(path.join(root, "apps", "web", "app", "page.tsx"), "utf8");
  assert.match(landing, /ANDROID_APP_URL \?/);
  assert.equal(ANDROID_APP_URL, null);
  assert.doesNotMatch(landing, /isn&apos;t built yet/);
});

test("the privacy policy says who is responsible, how to complain and what happens after a breach", () => {
  const policy = textOf("privacy");
  for (const words of [/data fiduciary/, /data processor/, /under 18/, /Data Protection Board/, /within 90 days/, /If something goes wrong/]) {
    assert.match(policy, words);
  }
  // Until a real person has agreed to be named, the page says so.
  if (!GRIEVANCE_OFFICER) assert.match(policy, /We will name the person/);
});

test("the pitch says what is missing, and the policy assistant is only coming soon", () => {
  const pitch = fs.readFileSync(path.join(root, "apps", "web", "app", "for-clinics", "page.tsx"), "utf8");
  for (const words of [/What Saarthi can&apos;t do yet/, /GST tax invoices/, /not ready for real patients/i]) assert.match(pitch, words);
  assert.doesNotMatch(pitch, /guarantee|trusted by|#1|best /i);
  assert.match(fs.readFileSync(path.join(root, "apps", "web", "next.config.ts"), "utf8"), /source: "\/policy-assistant\.html", destination: "\/roadmap", permanent: false/);
  assert.match(textOf("roadmap"), /Policy assistant[^"]*Coming soon/);
});

test("no page claims a certificate or that everything stays in India", () => {
  assert.doesNotMatch(JSON.stringify(SITE_PAGES), /certified|DPDP[- ]compliant|fully compliant|ABDM|HIPAA|India-hosted/i);
});

test("the waiting list is handled in Mumbai, and the poster's QR code address is a real page", () => {
  const vercel = JSON.parse(fs.readFileSync(path.join(root, "apps", "web", "vercel.json"), "utf8"));
  assert.deepEqual(vercel.regions, ["bom1"]);
  assert.ok(SITE_PAGES.some((p) => PATIENT_NOTICE_URL.endsWith(`/${p.slug}`)));
  assert.ok(fs.existsSync(path.join(root, "apps", "web", "public", "patient-notice-qr.svg")));
});

test("the public list says what the research papers feature sends, and to whom", () => {
  const list = textOf("companies-we-use");
  assert.match(list, /Anthropic/);
  assert.match(list, /PubMed Central/);
  assert.doesNotMatch(JSON.stringify(SITE_PAGES), /No AI company is used|or AI company receives anything/);
});
