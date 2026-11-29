import type { Metadata } from "next";
import { Archivo, DM_Sans } from "next/font/google";
import { GeistMono } from "geist/font/mono";
import "./globals.css";

const archivo = Archivo({ subsets: ["latin"], variable: "--font-archivo", axes: ["wdth"] });
const dmSans = DM_Sans({ subsets: ["latin"], variable: "--font-dm-sans" });

export const metadata: Metadata = {
  title: "TehcHouse Dashboard",
  description: "TehcHouse client workspace",
  robots: { index: false, follow: false, nocache: true },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${archivo.variable} ${dmSans.variable} ${GeistMono.variable} antialiased`}>
      <body className="min-h-screen bg-bg text-ink">
        {/* Same background as tehchouse.com: grain, blue spotlight on top, orange warmth at the bottom */}
        <svg className="bg-layer pointer-events-none fixed inset-0 z-0 h-full w-full" style={{ opacity: 0.14, mixBlendMode: "screen" }} aria-hidden="true">
          <filter id="grain">
            <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="4" stitchTiles="stitch" />
            <feColorMatrix type="saturate" values="0" />
          </filter>
          <rect width="100%" height="100%" filter="url(#grain)" />
        </svg>
        <div
          className="bg-layer pointer-events-none fixed inset-0 z-0"
          style={{ background: "radial-gradient(ellipse 80% 50% at 60% -10%, rgba(40,154,204,0.18) 0%, transparent 70%)" }}
        />
        <div
          className="bg-layer pointer-events-none fixed inset-0 z-0"
          style={{ background: "radial-gradient(ellipse 60% 40% at 50% 110%, rgba(229,100,45,0.12) 0%, transparent 65%)" }}
        />
        <div className="relative z-10">{children}</div>
      </body>
    </html>
  );
}
