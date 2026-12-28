import type { MetadataRoute } from "next";
import { SITE_URL } from "@/src/lib/site-pages";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/app", "/sign-in", "/sign-up"] },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
