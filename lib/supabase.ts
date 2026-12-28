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
  const allowedBuckets = ["mls-public", "mls-receipts"];
  const extensions: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
  };
  if (!allowedBuckets.includes(bucket)) throw new Error("Invalid upload destination.");
  if (!/^[0-9a-f-]{36}$/i.test(folder)) throw new Error("Invalid upload folder.");
  if (!file || !extensions[file.type]) throw new Error("Choose a JPG, PNG, or WebP image.");
  if (file.size <= 0 || file.size > 5 * 1024 * 1024) throw new Error("Image must be smaller than 5 MB.");
  const path = `${folder}/${crypto.randomUUID()}.${extensions[file.type]}`;
  const { error } = await supabase.storage.from(bucket).upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw error;
  return bucket === "mls-receipts" ? path : supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
}
