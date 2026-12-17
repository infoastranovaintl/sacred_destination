import type { Metadata, Viewport } from "next";
import { Poppins } from "next/font/google";
import { getAppUrl } from "@/config/env";
import { SmoothScroll } from "@/components/providers/smooth-scroll";
import { BackToTop } from "@/components/ui/back-to-top";
import "./globals.css";

const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(getAppUrl()),
  title: {
    default: "Sacred Destination — Thoughtful journeys, planned with care",
    template: "%s | Sacred Destination",
  },
  description:
    "Sacred Destination is a boutique travel agency planning considered journeys across the Himalaya, Asia, Europe and beyond. Plan your trip online and receive a personal quotation.",
  applicationName: "Sacred Destination",
  openGraph: {
    type: "website",
    siteName: "Sacred Destination",
    title: "Sacred Destination — Thoughtful journeys, planned with care",
    description:
      "Considered journeys across the Himalaya, Asia, Europe and beyond. Tell us how you like to travel; we will shape the details around you.",
    url: getAppUrl(),
    images: [{ url: "/images/seed/hero.jpg", width: 1200, height: 800, alt: "A hiker looking over a calm alpine lake" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Sacred Destination",
    description: "Thoughtful journeys, planned with care.",
    images: ["/images/seed/hero.jpg"],
  },
  icons: {
    icon: [{ url: "/icon.svg", type: "image/svg+xml" }],
    shortcut: "/favicon.ico",
    apple: "/apple-icon.png",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FFFFFF" },
    { media: "(prefers-color-scheme: dark)", color: "#0A171E" },
  ],
  width: "device-width",
  initialScale: 1,
};

const themeInit = `(function(){try{var s=localStorage.getItem('sd-theme');var m=window.matchMedia('(prefers-color-scheme: dark)').matches;var d=s==='dark'||(!s&&m);var e=document.documentElement;e.classList.toggle('dark',d);e.style.colorScheme=d?'dark':'light';}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={`${poppins.variable} h-full antialiased`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInit }} />
      </head>
      <body className="flex min-h-full flex-col bg-background font-sans text-foreground">
        <SmoothScroll>{children}</SmoothScroll>
        <BackToTop />
      </body>
    </html>
  );
}
