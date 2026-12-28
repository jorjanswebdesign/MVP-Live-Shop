import { createClient } from "@supabase/supabase-js";
export const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
export const peso = (n: number) => "₱" + Number(n).toLocaleString("en-PH");

export type VideoSource =
  | { type: "iframe"; src: string }
  | { type: "video"; src: string };

export function embed(url?: string): VideoSource | null {
  if (!url) return null;
  const value = url.trim();
  if (!value) return null;

  // Direct hosted video files (including signed URLs with query strings).
  if (/\.(mp4|webm|mov)(?:[?#]|$)/i.test(value)) {
    try {
      const parsed = new URL(value);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        return { type: "video", src: value };
      }
    } catch {}
    return null;
  }

  try {
    const u = new URL(value), h = u.hostname.replace(/^(www|m)\./, "");
    if (h === "youtu.be" || h === "youtube.com" || h === "youtube-nocookie.com") {
      const id = u.searchParams.get("v") || u.pathname.split("/").filter(Boolean).pop();
      return id ? { type: "iframe", src: `https://www.youtube.com/embed/${id}?playsinline=1` } : null;
    }
    if (h === "facebook.com" || h === "fb.watch")
      return { type: "iframe", src: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(value)}&show_text=false` };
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

export async function uploadVideo(folder: string, shopId: string, file: File) {
  const extensions: Record<string, string> = {
    "video/mp4": "mp4",
    "video/webm": "webm",
    "video/quicktime": "mov",
  };
  if (!/^[0-9a-f-]{36}$/i.test(folder) || !/^[0-9a-f-]{36}$/i.test(shopId)) {
    throw new Error("Invalid upload destination.");
  }
  const extension = extensions[file.type];
  if (!extension) throw new Error("Choose an MP4, WebM, or MOV video.");
  if (file.size <= 0 || file.size > 100 * 1024 * 1024) {
    throw new Error("Each video must be 100 MB or smaller.");
  }
  const path = `${folder}/${shopId}/${crypto.randomUUID()}.${extension}`;
  const { error } = await supabase.storage.from("mls-videos").upload(path, file, {
    contentType: file.type,
    upsert: false,
  });
  if (error) throw error;
  return {
    path,
    url: supabase.storage.from("mls-videos").getPublicUrl(path).data.publicUrl,
  };
}
