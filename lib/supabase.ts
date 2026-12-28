import { createClient } from "@supabase/supabase-js";
export const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
export const peso = (n: number) => "₱" + Number(n).toLocaleString("en-PH");
export function embed(url?: string) {
  if (!url) return null;
  try {
    const u = new URL(url), h = u.hostname.replace(/^(www|m)\./, "");
    if (h === "youtu.be" || h === "youtube.com") {
      const id = u.searchParams.get("v") || u.pathname.split("/").filter(Boolean).pop();
      return `https://www.youtube.com/embed/${id}?playsinline=1`;
    }
    if (h === "facebook.com" || h === "fb.watch")
      return `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(url)}&show_text=false`;
  } catch {}
  return null;
}
export async function upload(bucket: string, folder: string, file: File) {
  const path = `${folder}/${crypto.randomUUID()}.${file.name.split(".").pop()}`;
  const { error } = await supabase.storage.from(bucket).upload(path, file);
  if (error) throw error;
  return bucket === "mls-receipts" ? path : supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
}
