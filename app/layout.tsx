import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "leaflet/dist/leaflet.css";
import "./globals.css";
import "./patient-portal.css";
import "./therapist-builder.css";
import "./benefitflow.css";
import "./explorer.css";

const sans = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
});

export const metadata: Metadata = {
  title: "Keep My Therapist | Therapy that fits, without the insurance maze",
  description:
    "Find a therapist who fits your life, compare sample session costs, and see how to draft a request when your network falls short.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={sans.variable}>
      <body>{children}</body>
    </html>
  );
}
