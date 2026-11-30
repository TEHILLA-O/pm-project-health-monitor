import type { Metadata } from "next";
import { Fraunces, Outfit } from "next/font/google";
import { Shell } from "@/components/shell";
import { TooltipProvider } from "@/components/ui/tooltip";
import { pageAccess } from "@/lib/access";
import "./globals.css";

const display = Fraunces({ subsets: ["latin"], variable: "--font-display" });
const sans = Outfit({ subsets: ["latin"], variable: "--font-sans" });

export const dynamic = "force-dynamic";

const siteUrl = process.env.APP_BASE_URL || "http://localhost:3000";
const indexable = process.env.SITE_INDEX !== "no";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: "ProjectHub", template: "%s · ProjectHub" },
  description: "Daily project health, overdue work, and bottlenecks for a studio portfolio.",
  applicationName: "ProjectHub",
  robots: indexable ? { index: true, follow: true } : { index: false, follow: false },
  openGraph: {
    title: "ProjectHub",
    description: "Daily project health for the studio.",
    type: "website",
    images: ["/opengraph-image"],
  },
  twitter: {
    card: "summary_large_image",
    title: "ProjectHub",
    description: "Daily project health for the studio.",
    images: ["/opengraph-image"],
  },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const access = await pageAccess();
  return (
    <html lang="en">
      <body className={`${display.variable} ${sans.variable} font-sans antialiased`}>
        <TooltipProvider>
          <Shell banner={access.banner} signedIn={access.signedIn} authOn={access.authOn}>
            {children}
          </Shell>
        </TooltipProvider>
      </body>
    </html>
  );
}
