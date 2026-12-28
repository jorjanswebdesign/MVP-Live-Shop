import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
  title: "Live Shop – Sell live, get paid with GCash",
  description: "One link for your live video, products, chat and GCash orders. Start free.",
  openGraph: {
    title: "Live Shop – Sell live, get paid with GCash",
    description: "One link for your live video, products, chat and GCash orders. Start free.",
    type: "website",
    siteName: "Live Shop",
  },
  twitter: {
    card: "summary",
    title: "Live Shop – Sell live, get paid with GCash",
    description: "One link for your live video, products, chat and GCash orders. Start free.",
  },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body><div className="mx-auto min-h-screen max-w-md">{children}</div></body></html>;
}
