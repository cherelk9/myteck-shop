import type { Metadata, Viewport } from "next";
import "./globals.css";
import "./customer-features.css";

const brandIcon = "/icon.svg?v=20261207-store";
const legacyAppleIcon = "/myteck-logo.jpg?v=20261207-store";

export const metadata: Metadata = {
  title: "Myteck Store",
  description: "Une nouvelle expérience de commerce, simple et élégante.",
  applicationName: "Myteck Store",
  manifest: "/manifest.webmanifest?v=20261207-store",
  appleWebApp: { capable: true, statusBarStyle: "default", title: "Myteck Store" },
  icons: {
    icon: [{ url: brandIcon, type: "image/svg+xml" }],
    shortcut: [{ url: brandIcon, type: "image/svg+xml" }],
    apple: [{ url: legacyAppleIcon, type: "image/jpeg", sizes: "192x192" }]
  }
};
export const viewport: Viewport = { themeColor: "#5965e8", width: "device-width", initialScale: 1 };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="fr"><body>{children}</body></html>;
}
