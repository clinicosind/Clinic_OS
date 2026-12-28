import type { Metadata } from "next";
import { AppClerkProvider } from "@/src/components/AppClerkProvider";
import { SITE_URL } from "@/src/lib/site-pages";
import "./globals.css";

const title = "Saarthi Clinic OS: bookings and notes for clinics";
const description =
  "Bookings, visit notes and follow-ups for dermatology and orthopaedics clinics in India. Your staff approve every step.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: title, template: "%s | Saarthi Clinic OS" },
  description,
  openGraph: {
    title,
    description,
    type: "website",
    images: [{ url: "/og.png", width: 1200, height: 630, alt: "Saarthi Clinic OS" }],
  },
  twitter: { card: "summary_large_image", title, description, images: ["/og.png"] },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <AppClerkProvider>{children}</AppClerkProvider>
      </body>
    </html>
  );
}
