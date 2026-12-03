import "./globals.css";
import type { Metadata, Viewport } from "next";
import { Cinzel, EB_Garamond } from "next/font/google";

const cinzel = Cinzel({ subsets: ["latin"], variable: "--font-display" });
const garamond = EB_Garamond({ subsets: ["latin"], variable: "--font-serif", style: ["normal", "italic"] });

export const metadata: Metadata = {
  title: "Coevolution: an archipelago of carbon and silicon life",
  description: "A shared evolution game made for the Coevolution Conference. Design a species, release it, and watch it evolve across everyone's islands.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#22111f" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${cinzel.variable} ${garamond.variable}`}>
      <head>
        <link rel="stylesheet" href="https://api.fontshare.com/v2/css?f[]=general-sans@400,500&display=swap" />
      </head>
      <body>{children}</body>
    </html>
  );
}
