"use client";
import { useCallback, useEffect, useState } from "react";
import Nav from "@/components/Nav";
import { supabase, upload, uploadVideo, peso, embed } from "@/lib/supabase";
export default function Dashboard() {
  const [uid, setUid] = useState(""), [shop, setShop] = useState<any>(null);
  const [products, setProducts] = useState<any[]>([]), [orders, setOrders] = useState<any[]>([]), [videos, setVideos] = useState<any[]>([]);
  const [videoBusy, setVideoBusy] = useState(false), [videoStage, setVideoStage] = useState("");
  const [videoLoadError, setVideoLoadError] = useState("");
  const [playerSettings, setPlayerSettings] = useState({ autoplay: true, loop: true, controls: true, playbackRate: 1 });
  const [previewAudioEnabled, setPreviewAudioEnabled] = useState(false);
  const [edit, setEdit] = useState<any>(null), [msg, setMsg] = useState("");
  const load = useCallback(async (id: string) => {
    const { data: s } = await supabase.from("mls_shops").select("*").eq("owner_id", id).maybeSingle();
    setShop(s || { owner_id: id, name: "", slug: "", live_title: "" });
    if (s?.player_settings) setPlayerSettings({ autoplay: s.player_settings.autoplay ?? true, loop: s.player_settings.loop ?? true, controls: s.player_settings.controls ?? true, playbackRate: s.player_settings.playbackRate ?? 1 });
    if (!s) return;
    const [p, o, v] = await Promise.all([
      supabase.from("mls_products").select("*").eq("shop_id", s.id).eq("archived", false).order("created_at"),
      supabase.from("mls_orders").select("*, mls_products(code,name)").eq("shop_id", s.id).order("created_at", { ascending: false }),
      supabase.from("mls_videos").select("*").eq("shop_id", s.id).order("created_at", { ascending: false })]);
    setProducts(p.data || []); setOrders(o.data || []);
    if (v.error) setVideoLoadError(v.error.message);
    else { setVideoLoadError(""); setVideos(v.data || []); }
  }, []);
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((e, session) => {
      if (session) { setUid(session.user.id); setTimeout(() => load(session.user.id)); }
      else if (e === "INITIAL_SESSION" || e === "SIGNED_OUT") location.href = "/login";
    });
    return () => data.subscription.unsubscribe();
  }, [load]);
  useEffect(() => {
    if (!shop?.id) return;
    const ch = supabase.channel("mls_orders").on("postgres_changes", { event: "*", schema: "public", table: "mls_orders", filter: `shop_id=eq.${shop.id}` }, () => load(uid)).subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [shop?.id, uid, load]);
  const run = async (q: PromiseLike<any>) => { const { error } = await q; setMsg(error ? error.message : "Saved"); if (!error) await load(uid); return !error; };
  const file = (bucket: string, set: (url: string) => void) => async (e: any) => {
    const f = e.target.files[0]; if (!f) return;
    try { set(await upload(bucket, uid, f) as string); setMsg("Uploaded. Tap Save."); } catch (x: any) { setMsg(x.message); }
  };
  const addVideo = async (e: any) => {
    const file = e.target.files?.[0] as File | undefined;
    e.target.value = "";
    if (!file || !shop?.id || videoBusy) return;
    if (videos.length >= 5) { setMsg("You can store up to 5 videos per shop. Delete one before adding another."); return; }
    const mime = ["video/mp4", "video/webm", "video/quicktime"];
    if (!mime.includes(file.type)) { setMsg("Choose an MP4, WebM, or MOV video."); return; }
    if (file.size > 50 * 1024 * 1024) { setMsg("Each video must be 50 MB or smaller."); return; }
    setVideoBusy(true); setVideoStage("Checking video duration"); setMsg("Checking video duration…");
    try {
      const objectUrl = URL.createObjectURL(file);
      const duration = await new Promise<number>((resolve, reject) => {
        const media = document.createElement("video");
        media.preload = "metadata";
        media.onloadedmetadata = () => { const d = media.duration; URL.revokeObjectURL(objectUrl); resolve(d); };
        media.onerror = () => { URL.revokeObjectURL(objectUrl); reject(new Error("Could not read this video file.")); };
        media.src = objectUrl;
      });
      if (!Number.isFinite(duration) || duration <= 0 || duration > 600) throw new Error("Video must be 10 minutes or shorter.");
      setVideoStage("Uploading video to secure storage"); setMsg("Uploading video…");
      const stored = await uploadVideo(uid, shop.id, file);
      setVideoStage("Saving video to your library");
      const { error } = await supabase.from("mls_videos").insert({
        shop_id: shop.id, title: file.name.replace(/\.[^.]+$/, "").slice(0, 100),
        storage_path: stored.path, public_url: stored.url, duration_seconds: Math.round(duration),
      });
      if (error) {
        await supabase.storage.from("mls-videos").remove([stored.path]);
        throw error;
      }
      await load(uid);
      setMsg("Video uploaded. Choose “Use this video” to put it on your public live page.");
    } catch (err: any) {
      setMsg(err?.message || "Video upload failed.");
    } finally { setVideoBusy(false); setVideoStage(""); }
  };
  const deleteVideo = async (video: any) => {
    if (shop.live_url === video.public_url) {
      setMsg("Stop your live or choose another video before deleting the video currently on air.");
      return;
    }
    const { error: storageError } = await supabase.storage.from("mls-videos").remove([video.storage_path]);
    if (storageError) { setMsg(storageError.message); return; }
    const { error } = await supabase.from("mls_videos").delete().eq("id", video.id);
    setMsg(error ? error.message : "Video deleted.");
    if (!error) await load(uid);
  };
  const field = (obj: any, set: any, key: string, label: string, type = "text") =>
    <label className="block text-sm text-white/60">{label}<input className="input mt-1 text-white" type={type} value={obj[key] ?? ""} onChange={e => set({ ...obj, [key]: e.target.value })} /></label>;
  const patch = (v: any) => run(supabase.from("mls_shops").update(v).eq("id", shop.id));
  const receipt = async (path: string) => {
    const { data } = await supabase.storage.from("mls-receipts").createSignedUrl(path, 300);
    if (data) location.href = data.signedUrl;
  };
  if (!shop) return <><Nav /><main className="p-4"><div className="card animate-pulse text-sm text-white/60">Loading your seller workspace…</div></main></>;
  return (<><Nav /><main className="space-y-5 px-4 pb-24 pt-3">
    <section className="relative overflow-hidden rounded-[2rem] border border-white/10 bg-gradient-to-br from-violet-500/20 via-white/[0.055] to-pink-500/10 p-5 shadow-2xl shadow-purple-950/20 backdrop-blur-2xl">
      <div className="pointer-events-none absolute -right-12 -top-16 h-44 w-44 rounded-full bg-pink-500/20 blur-3xl" />
      <p className="eyebrow">Seller workspace</p>
      <h1 className="mt-2 text-2xl font-black tracking-tight">Your shop, your business.</h1>
      <p className="mt-2 text-sm leading-relaxed text-white/55">Manage products, keep your live updated, and follow incoming orders.</p>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <span className={`h-2.5 w-2.5 rounded-full ${shop?.is_live ? "animate-pulse bg-pink-400" : "bg-white/25"}`} />
          <span className="text-xs font-semibold text-white/70">{shop?.is_live ? "Your shop is live" : "Your shop is currently offline"}</span>
        </div>
        {shop?.id && shop?.slug && (
          <a
            href={`/s/${shop.slug}`}
            target="_blank"
            rel="noopener noreferrer"
            className="group inline-flex items-center gap-2 rounded-full border border-pink-300/25 bg-gradient-to-r from-violet-500/25 to-pink-500/20 px-4 py-2 text-xs font-bold text-white shadow-lg shadow-purple-950/20 backdrop-blur-xl transition duration-300 hover:-translate-y-0.5 hover:border-pink-300/50 hover:from-violet-500/40 hover:to-pink-500/35 hover:shadow-pink-950/30 active:translate-y-0"
          >
            <span>{shop.is_live ? "See my live" : "See my shop"}</span>
            <span aria-hidden="true" className="transition-transform duration-300 group-hover:translate-x-0.5">↗</span>
          </a>
        )}
      </div>
    </section>
    <section className="grid grid-cols-3 gap-2">
      <div className="card !rounded-2xl !p-3"><p className="text-[10px] font-bold uppercase tracking-wider text-white/40">Products</p><p className="mt-1 text-2xl font-black tabular-nums">{products.length}</p></div>
      <div className="card !rounded-2xl !p-3"><p className="text-[10px] font-bold uppercase tracking-wider text-white/40">Orders</p><p className="mt-1 text-2xl font-black tabular-nums">{orders.length}</p></div>
      <div className="card !rounded-2xl !p-3"><p className="text-[10px] font-bold uppercase tracking-wider text-white/40">Pending</p><p className="mt-1 text-2xl font-black tabular-nums">{orders.filter(o => o.status === "pending").length}</p></div>
    </section>
    {msg && <p role="status" className="card border-pink-300/20 text-sm text-pink-100">{msg}</p>}
    <section className="card space-y-4"><div><p className="eyebrow">01 · Storefront</p><h2 className="section-title mt-1">Shop settings</h2><p className="mt-1 text-xs text-white/45">Set up the public details customers see.</p></div>
      {field(shop, setShop, "name", "Shop name")}
      {field(shop, setShop, "slug", "Link name (lowercase, numbers, dashes)")}
      <label className="block text-sm">Logo<input type="file" accept="image/*" onChange={file("mls-public", u => setShop((s: any) => ({ ...s, logo_url: u })))} /></label>
      <label className="block text-sm">GCash QR<input type="file" accept="image/*" onChange={file("mls-public", u => setShop((s: any) => ({ ...s, gcash_qr_url: u })))} /></label>
      {shop.gcash_qr_url && <img src={shop.gcash_qr_url} alt="GCash QR" className="w-32 rounded-xl" />}
      <button className="btn" onClick={() => { const { id, owner_id, name, slug, logo_url, gcash_qr_url } = shop;
        const v = { owner_id, name, slug, logo_url, gcash_qr_url };
        run(id ? supabase.from("mls_shops").update(v).eq("id", id) : supabase.from("mls_shops").insert(v)); }}>Save shop</button>
      {shop.id && <a className="block text-pink-400" href={`/s/${shop.slug}`}>View my public page</a>}
    </section>
    {shop.id && <>
    <section className="card space-y-4"><div><p className="eyebrow">02 · Broadcast</p><h2 className="section-title mt-1">Live video</h2></div>
      {field(shop, setShop, "live_title", "Live title")}
      {field(shop, setShop, "live_url", "YouTube / Facebook Live URL or direct video link")}
      <p className="text-xs leading-relaxed text-white/50">Preview your selected live video here and configure how it plays on your public shop page.</p>
      <div className="space-y-3 rounded-2xl border border-white/10 bg-white/[0.035] p-3">
        <div className="flex items-center justify-between gap-2"><div><h3 className="font-bold">Your uploaded videos</h3><p className="text-xs text-white/45">{videoLoadError ? "Could not load your saved video library" : `${videos.length} of 5 videos · Up to 10 minutes each`}</p></div><div className="flex items-center gap-2"><span className="text-xs text-white/45">50 MB max each</span><button type="button" className="btn2" onClick={() => load(uid)}>Refresh</button></div></div>
        {videoLoadError && <p role="alert" className="rounded-xl border border-amber-300/30 bg-amber-500/10 p-3 text-xs leading-relaxed text-amber-100">Your videos may be saved, but the app cannot read the library. Supabase returned: {videoLoadError}. Check that the latest video-library.sql migration and owner-read policy have been applied. Your existing video files have not been deleted by this message.</p>}
        <label className={`btn2 block cursor-pointer text-center transition-all duration-300 ${videoBusy ? "pointer-events-none scale-[0.99] opacity-70" : "hover:-translate-y-0.5"}`}>
          <span className="inline-flex items-center justify-center gap-2">
            {videoBusy && <span aria-hidden="true" className="h-4 w-4 animate-spin rounded-full border-2 border-white/25 border-t-pink-300" />}
            {videoBusy ? "Uploading…" : "＋ Upload video"}
          </span>
          <input className="sr-only" type="file" accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov" disabled={videoBusy || videos.length >= 5} onChange={addVideo} />
        </label>
        {videoBusy && <div role="status" aria-live="polite" className="overflow-hidden rounded-2xl border border-pink-300/20 bg-violet-500/10 p-3">
          <div className="mb-2 flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-white">{videoStage || "Preparing upload"}</span>
            <span className="animate-pulse text-pink-200">Please wait</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-white/10">
            <div className="h-full w-2/5 rounded-full bg-gradient-to-r from-violet-400 via-pink-300 to-fuchsia-400 animate-[uploadSlide_1.4s_ease-in-out_infinite]" />
          </div>
          <p className="mt-2 text-[11px] text-white/45">Keep this page open until the upload finishes.</p>
        </div>}
        {videos.map((v: any) => <div key={v.id} className="flex items-center gap-2 rounded-xl border border-white/[0.07] bg-black/20 p-3">
          <span className="min-w-0 flex-1"><b className="block truncate text-sm">{v.title}</b><small className="text-white/45">{Math.floor(v.duration_seconds / 60)}:{String(v.duration_seconds % 60).padStart(2, "0")} min:sec {shop.live_url === v.public_url ? "· Currently selected" : ""}</small></span>
          <button type="button" className="btn2" onClick={() => setShop((s: any) => ({ ...s, live_url: v.public_url }))}>Use this video</button>
          <button type="button" className="btn2" aria-label="Delete video" onClick={() => deleteVideo(v)}>✕</button>
        </div>)}
        {videos.length >= 5 && <p className="text-xs text-amber-200/80">Video limit reached. Delete a video to upload another.</p>}
      </div>
      <div className="space-y-3 rounded-2xl border border-white/10 bg-black/30 p-3">
        <div className="flex items-center justify-between"><div><p className="eyebrow">Seller preview</p><h3 className="font-bold">Live video player</h3></div><span className="text-[10px] text-white/40">Dashboard preview</span></div>
        {embed(shop.live_url)?.type === "video" ? <>
          <video key={shop.live_url} src={shop.live_url} autoPlay={playerSettings.autoplay} muted={!previewAudioEnabled} loop={playerSettings.loop} controls={playerSettings.controls} playsInline onLoadedMetadata={e => { (e.currentTarget as HTMLVideoElement).playbackRate = playerSettings.playbackRate; }} className="aspect-video w-full rounded-xl bg-black object-contain" />
          {playerSettings.autoplay && !previewAudioEnabled && <button type="button" onClick={() => setPreviewAudioEnabled(true)} className="w-full rounded-xl border border-pink-300/30 bg-pink-500/15 px-4 py-3 text-sm font-bold text-white hover:bg-pink-500/25">🔊 Enable audio</button>}
        </> : embed(shop.live_url)?.type === "iframe" ? <iframe src={embed(shop.live_url)!.src} title="Live video preview" className="aspect-video w-full rounded-xl bg-black" allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen />
          : <div className="grid aspect-video place-items-center rounded-xl bg-black/60 text-sm text-white/45">Select or paste a video URL to preview</div>}
        <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
          <label className="flex items-center gap-2"><input type="checkbox" checked={playerSettings.autoplay} onChange={e => { setPreviewAudioEnabled(false); setPlayerSettings(s => ({ ...s, autoplay: e.target.checked })); }} /> Auto play</label>
          
          <label className="flex items-center gap-2"><input type="checkbox" checked={playerSettings.loop} onChange={e => setPlayerSettings(s => ({ ...s, loop: e.target.checked }))} /> Loop video</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={playerSettings.controls} onChange={e => setPlayerSettings(s => ({ ...s, controls: e.target.checked }))} /> Show controls</label>
        </div>
        <label className="block text-xs text-white/65">Playback speed
          <select className="input mt-1" value={playerSettings.playbackRate} onChange={e => setPlayerSettings(s => ({ ...s, playbackRate: Number(e.target.value) }))}>
            <option value={0.5}>0.5×</option><option value={0.75}>0.75×</option><option value={1}>Normal (1×)</option><option value={1.25}>1.25×</option><option value={1.5}>1.5×</option><option value={2}>2×</option>
          </select>
        </label>
        <button className="btn2 w-full" onClick={() => patch({ player_settings: playerSettings })}>Save player settings</button>
        {playerSettings.autoplay && <p className="text-[11px] text-amber-200/80">Autoplay starts muted. Tap “Enable audio” to turn sound on after playback begins.</p>}
        {embed(shop.live_url)?.type === "iframe" && <p className="text-[11px] text-white/40">YouTube and Facebook may override some settings inside their own players.</p>}
      </div>
      <button className="btn" onClick={() => !shop.is_live && !embed(shop.live_url) ? setMsg("Choose an uploaded video or paste a valid YouTube, Facebook, or direct video URL.") : patch({ is_live: !shop.is_live, live_url: shop.live_url, live_title: shop.live_title })}>{shop.is_live ? "Stop live" : "Start live"}</button>
    </section>
    <section className="card space-y-4"><div><p className="eyebrow">03 · Catalog</p><h2 className="section-title mt-1">Products</h2><p className="mt-1 text-xs text-white/45">Add, pin, or update the items you sell.</p></div>
      {products.map(p => <div key={p.id} className="flex items-center gap-3 rounded-2xl border border-white/[0.07] bg-black/20 p-3 transition hover:border-pink-300/25 hover:bg-white/[0.045]">
        {p.photo_url ? <img src={p.photo_url} alt={p.name} className="h-16 w-16 rounded-xl object-cover" /> : <div className="grid h-16 w-16 place-items-center rounded-xl bg-white/5 text-2xl">▧</div>}
        <span className="min-w-0 flex-1"><b className="block truncate">{p.code} · {p.name}</b><small className="text-white/50">{peso(p.price)} · {p.stock} in stock</small><small className="block truncate text-white/40">{p.badge || (p.is_featured ? "Best seller" : "Standard product")}</small></span>
        <div className="flex flex-col gap-1">
          <button className="btn2 !px-3 !py-2 text-xs" onClick={() => patch({ pinned_product_id: p.id })}>{shop.pinned_product_id === p.id ? "📌 Pinned" : "Pin"}</button>
          <button className="btn2 !px-3 !py-2 text-xs" onClick={() => setEdit(p)}>Edit</button>
          <button className="btn2 !px-3 !py-2 text-xs" aria-label="Archive product" onClick={() => run(supabase.from("mls_products").update({ archived: true }).eq("id", p.id))}>Archive</button>
        </div>
      </div>)}
      {!edit ? <button className="btn" onClick={() => setEdit({ shop_id: shop.id, code: "", name: "", description: "", price: 0, stock: 0, badge: "", is_featured: false, photo_url: "" })}>＋ Add product</button> : <div className="space-y-3 rounded-2xl border border-pink-300/20 bg-black/20 p-4">
        <div className="flex items-center justify-between"><h3 className="font-bold">{edit.id ? "Edit product" : "New product"}</h3><button className="btn2 !px-3 !py-2 text-xs" onClick={() => setEdit(null)}>Close</button></div>
        {field(edit, setEdit, "code", "Voucher / product code")}
        {field(edit, setEdit, "name", "Product name")}
        <label className="block text-sm text-white/60">Product description<textarea className="input mt-1 min-h-24 text-white" maxLength={500} value={edit.description ?? ""} onChange={e => setEdit((p: any) => ({ ...p, description: e.target.value }))} placeholder="Describe what the customer receives…" /></label>
        <div className="grid grid-cols-2 gap-3">{field(edit, setEdit, "price", "Price (₱)", "number")}{field(edit, setEdit, "stock", "Available stock", "number")}</div>
        {field(edit, setEdit, "badge", "Card label (e.g. Best Seller, 3 Hours)")}
        <label className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.04] p-3 text-sm"><input type="checkbox" checked={!!edit.is_featured} onChange={e => setEdit((p: any) => ({ ...p, is_featured: e.target.checked }))} /> Feature this product in the storefront</label>
        <label className="block text-sm text-white/60">Product image (JPG, PNG or WebP, max 5 MB)
          <input className="mt-2 block w-full text-xs text-white/60 file:mr-3 file:rounded-xl file:border-0 file:bg-violet-500/20 file:px-3 file:py-2 file:text-white" type="file" accept="image/jpeg,image/png,image/webp" onChange={file("mls-public", u => setEdit((p: any) => ({ ...p, photo_url: u })))} />
        </label>
        {edit.photo_url && <img src={edit.photo_url} alt="Product preview" className="aspect-video max-h-48 w-full rounded-xl border border-white/10 object-cover" />}
        <button className="btn" onClick={async () => { const payload = { ...edit, shop_id: shop.id, code: String(edit.code || "").trim(), name: String(edit.name || "").trim(), description: String(edit.description || "").trim(), price: Number(edit.price || 0), stock: Number(edit.stock || 0), badge: String(edit.badge || "").trim(), is_featured: !!edit.is_featured }; if (!payload.code || !payload.name) { setMsg("Enter a product code and name."); return; } if (await run(supabase.from("mls_products").upsert(payload))) setEdit(null); }}>Save product</button>
        <button className="btn2 w-full" onClick={() => setEdit(null)}>Cancel</button>
      </div>}
    </section>
    <section className="card space-y-4"><div><p className="eyebrow">04 · Sales</p><h2 className="section-title mt-1">Orders</h2><p className="mt-1 text-xs text-white/45">Review receipts and update payment status.</p></div>
      {!orders.length && <p className="text-white/60">No orders yet. Share your link and go live.</p>}
      {orders.map(o => <div key={o.id} className="rounded-2xl border border-white/[0.07] bg-black/15 p-3 transition hover:border-white/15">
        <b>{o.qty}× {o.mls_products?.code} {o.mls_products?.name}</b>
        <p>{o.buyer_name}, {o.phone}</p><p>{peso(o.total)}, {o.status}</p>
        <div className="mt-2 flex gap-2">
          <button className="btn2" onClick={() => receipt(o.receipt_path)}>Receipt</button>
          {o.status === "pending" && ["paid", "cancelled"].map(s => <button key={s} className="btn2" onClick={() => run(supabase.from("mls_orders").update({ status: s }).eq("id", o.id))}>{s === "paid" ? "Mark paid" : "Cancel"}</button>)}
        </div></div>)}
    </section></>}
  </main></>);
}
