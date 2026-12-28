import type { Metadata } from "next";
import { supabase } from "@/lib/supabase";
import Viewer from "./Viewer";
export const dynamic = "force-dynamic";
type P = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { slug } = await params;
  const { data: s } = await supabase.from("mls_shops").select("*").eq("slug", slug).maybeSingle();
  if (!s) return { title: "Shop not found" };
  const title = s.is_live ? `🔴 LIVE: ${s.live_title || s.name}` : s.name;
  const images = s.logo_url ? [s.logo_url] : [];
  const description = `Shop ${s.name} and pay with GCash`;
  return { title, description, openGraph: { title, description, images, url: `/s/${slug}`, siteName: s.name }, twitter: { card: "summary", title, images } };
}
export default async function Page({ params }: P) {
  return <Viewer slug={(await params).slug} />;
}
