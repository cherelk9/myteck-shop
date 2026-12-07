import type { Metadata, Viewport } from "next";
import "./globals.css";
import "./customer-features.css";

export const metadata: Metadata = {
  title: "Myteck Shop",
  description: "Une nouvelle expérience de commerce, simple et élégante.",
  applicationName: "Myteck Shop",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, statusBarStyle: "default", title: "Myteck Shop" },
  icons: { icon: "/myteck-logo.jpg", shortcut: "/myteck-logo.jpg", apple: "/myteck-logo.jpg" }
};
export const viewport: Viewport = { themeColor: "#5965e8", width: "device-width", initialScale: 1 };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="fr"><body>{children}</body></html>;
}