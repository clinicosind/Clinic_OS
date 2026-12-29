import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PriceBuilder } from "@/src/components/PriceBuilder";
import { SiteFrame } from "@/src/components/SiteFrame";
import { SITE_PAGES } from "@/src/lib/site-pages";
import styles from "@/app/landing.module.css";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => SITE_PAGES.map(({ slug }) => ({ slug }));

const find = async ({ params }: Props) => {
  const { slug } = await params;
  return SITE_PAGES.find((page) => page.slug === slug) ?? notFound();
};

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { slug, title, description } = await find(props);
  const url = `/${slug}`;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, type: "website", images: ["/og.png"] },
    twitter: { card: "summary_large_image", title, description, images: ["/og.png"] },
  };
}

export default async function SitePage(props: Props) {
  const page = await find(props);
  return (
    <SiteFrame>
      <div className={styles.lead}>
        <h1>{page.title}</h1>
        <p>{page.intro}</p>
        {page.updated && (
          <small>
            Last updated{" "}
            <time dateTime={page.updated}>
              {new Date(page.updated).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })}
            </time>
          </small>
        )}
      </div>
      {page.slug === "pricing" && <PriceBuilder />}
      <div className={styles.sections}>
        {page.sections.map((section) => (
          <section key={section.heading} lang={section.lang}>
            <h2>{section.heading}</h2>
            <div>
              {section.text?.map((text) => <p key={text}>{text}</p>)}
              {section.list && <ul>{section.list.map((item) => <li key={item}>{item}</li>)}</ul>}
              {section.links && (
                <p className={styles.links}>
                  {section.links.map((link) => <a key={link.href} href={link.href}>{link.label}</a>)}
                </p>
              )}
            </div>
          </section>
        ))}
      </div>
    </SiteFrame>
  );
}
