import type { Metadata, Viewport } from "next";
import { Inconsolata, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const inconsolata = Inconsolata({
  variable: "--font-inconsolata",
  subsets: ["latin", "latin-ext"],
  weight: "variable",
  axes: ["wdth"],
  display: "swap",
});

const jetbrains = JetBrains_Mono({
  variable: "--font-jetbrains",
  subsets: ["latin", "latin-ext"],
  weight: "variable",
  display: "swap",
});

const DEFAULT_TITLE = "LinkHub — Everything you do, one link";
const DEFAULT_DESCRIPTION =
  "Everything you do, one link. Projects, websites, music, social profiles, communities, shops, videos, and photo galleries. Passwordless email login. Zero tracking.";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#080808",
};

export const metadata: Metadata = {
  applicationName: "LinkHub",
  title: { default: DEFAULT_TITLE, template: "%s — LinkHub" },
  description: DEFAULT_DESCRIPTION,
  keywords: [
    "link hub",
    "link in bio",
    "everything you do one link",
    "portfolio links",
    "creator hub",
    "project links",
    "music links",
    "social links",
  ],
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName: "LinkHub",
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
    url: "/",
  },
  twitter: {
    card: "summary_large_image",
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inconsolata.variable} ${jetbrains.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col overflow-x-clip bg-[#080808] font-mono text-[#F4F2EE] selection:bg-[#FF2A1F] selection:text-[#F4F2EE]">
        {children}
      </body>
    </html>
  );
}
