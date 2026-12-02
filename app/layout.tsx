import type { Metadata } from "next";
import "leaflet/dist/leaflet.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "Keep My Therapist | Find care that fits",
  description: "Explore therapist matches and prepare a network exception request when the best care is outside your insurance network.",
};
export default function RootLayout({children}: Readonly<{children:React.ReactNode}>) {
  return <html lang="en"><body>{children}</body></html>;
}
