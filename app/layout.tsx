import "./globals.css";
export const metadata = { title: "Live Shop", description: "Sell on live, get paid with GCash",
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000") };
export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body><div className="mx-auto min-h-screen max-w-md">{children}</div></body></html>;
}
