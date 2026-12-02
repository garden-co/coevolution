import "./globals.css";
import type { Metadata, Viewport } from "next";

export const metadata: Metadata = {
  title: "Coevolution: an archipelago of carbon and silicon life",
  description: "A shared evolution game for the Coevolution Conference. Design a species, release it, and watch it evolve across everyone's islands.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#0b0d10" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
