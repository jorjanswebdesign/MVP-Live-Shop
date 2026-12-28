"use client";
import { useCallback, useEffect, useState } from "react";
import Nav from "@/components/Nav";
import { supabase, embed, peso } from "@/lib/supabase";

export default function Viewer({ slug }: { slug: string }) {
  const [shop, setShop] = useState<any>(), [products, setProducts] = useState<any[]>([]);
  const [videos, setVideos] = useState<any[]>([]), [playerUrl, setPlayerUrl] = useState("");
  const [playerTitle, setPlayerTitle] = useState("");
  const [loop, setLoop] = useState(true), [autoPlay, setAutoPlay] = useState(true);
  const [muted, setMuted] = useState(true), [controls, setControls] = useState(true);
  const [chat, setChat] = useState<any[]>([]), [name, setName] = useState(""), [body, setBody] = useState("");
  const [chatBusy, setChatBusy] = useState(false), [chatError, setChatError] = useState("");

  const load = useCallback(async () => {
    const { data: s } = await supabase.from("mls_shops").select("*").eq("slug", slug).maybeSingle();
    setShop(s);
    if (!s) return;
    const [p, m, v] = await Promise.all([
      supabase.from("mls_products").select("*").eq("shop_id", s.id).eq("archived", false).order("created_at"),
      supabase.from("mls_messages").select("*").eq("shop_id", s.id).order("created_at", { ascending: false }).limit(50),
      supabase.from("mls_videos").select("id,title,public_url,duration_seconds,created_at").eq("shop_id", s.id).order("created_at", { ascending: false })
    ]);
    setProducts(p.data || []);
    setChat((m.data || []).reverse());
    setVideos(v.data || []);
    setPlayerUrl(current => current || (s.is_live ? s.live_url || "" : ""));
    setPlayerTitle(current => current || (s.is_live ? s.live_title || s.name : ""));
  }, [slug]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (!shop?.id) return;
    const on = (table: string, filter: string) => ({ event: "*" as const, schema: "public", table, filter });
    const ch = supabase.channel("shop-" + shop.id)
      .on("postgres_changes", on("mls_shops", `id=eq.${shop.id}`), load)
      .on("postgres_changes", on("mls_products", `shop_id=eq.${shop.id}`), load)
      .on("postgres_changes", on("mls_messages", `shop_id=eq.${shop.id}`), load)
      .on("postgres_changes", on("mls_videos", `shop_id=eq.${shop.id}`), load).subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [shop?.id, load]);

  if (shop === undefined) return <p className="p-4">Loading…</p>;
  if (!shop) return <p className="p-4">Shop not found. Check the link.</p>;
  const pin = products.find(p => p.id === shop.pinned_product_id);
  const src = embed(playerUrl);
  const selectedIsLive = Boolean(shop.is_live && playerUrl && playerUrl === shop.live_url);
  const link = (p: any) => `/s/${slug}/order/${p.id}`;
  const share = async () => {
    const data = { title: shop.live_title || shop.name, url: location.href };
    try { if (navigator.share) await navigator.share(data); else { await navigator.clipboard.writeText(data.url); alert("Link copied"); } } catch {}
  };
  const playVideo = (v: any) => {
    setPlayerUrl(v.public_url);
    setPlayerTitle(v.title);
    setAutoPlay(true);
  };
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim(), cleanBody = body.trim();
    if (!cleanName || !cleanBody || chatBusy) return;
    setChatBusy(true); setChatError("");
    const { error } = await supabase.from("mls_messages").insert({ shop_id: shop.id, name: cleanName, body: cleanBody });
    if (error) setChatError("Message could not be sent. Please try again.");
    else setBody("");
    setChatBusy(false);
  };

  return (<><Nav />
    <section className="relative bg-black">
      <div className="relative aspect-video w-full overflow-hidden">
        {src?.type === "video" ? <video key={src.src} src={src.src} autoPlay={autoPlay} loop={loop} muted={muted} controls={controls} playsInline className="h-full w-full object-contain" />
          : src?.type === "iframe" ? <iframe key={src.src} src={src.src} title={playerTitle || "Shop video player"} className="h-full w-full" allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen />
          : <div className="grid h-full place-items-center text-center text-white/60"><div><div className="mb-2 text-4xl">▶</div><p>No video selected</p><p className="mt-1 text-xs text-white/35">Choose a video from the gallery below.</p></div></div>}
        {selectedIsLive && <div className="absolute left-3 top-3 inline-flex items-center gap-2 rounded-full border border-red-300/30 bg-red-600/90 px-3 py-1.5 text-xs font-black tracking-wider text-white shadow-lg"><span className="h-2 w-2 animate-pulse rounded-full bg-white" /> LIVE</div>}
        {playerTitle && <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/85 to-transparent px-4 pb-3 pt-10"><p className="truncate text-sm font-bold text-white">{playerTitle}</p></div>}
      </div>
      <div className="flex flex-wrap items-center gap-3 border-t border-white/10 bg-[#100b18] px-3 py-3">
        <label className="flex items-center gap-2 text-xs text-white/75"><input type="checkbox" checked={autoPlay} onChange={e => setAutoPlay(e.target.checked)} /> Autoplay</label>
        <label className="flex items-center gap-2 text-xs text-white/75"><input type="checkbox" checked={loop} onChange={e => setLoop(e.target.checked)} /> Loop</label>
        <label className="flex items-center gap-2 text-xs text-white/75"><input type="checkbox" checked={muted} onChange={e => setMuted(e.target.checked)} /> Muted</label>
        <label className="flex items-center gap-2 text-xs text-white/75"><input type="checkbox" checked={controls} onChange={e => setControls(e.target.checked)} /> Controls</label>
      </div>
      {src?.type === "iframe" && <p className="bg-[#100b18] px-3 pb-3 text-[11px] text-white/40">Playback settings above apply to uploaded videos. YouTube and Facebook control their own player settings.</p>}
    </section>

    <main className="space-y-4 p-4 pb-28">
      <div className="flex items-center justify-between"><div><h1 className="text-xl font-black">{shop.name}</h1>{shop.is_live && <p className="mt-1 text-xs font-bold text-red-300">● SELLER IS LIVE NOW</p>}</div><button className="btn2" onClick={share}>Share</button></div>

      <section className="card space-y-3">
        <div className="flex items-center justify-between gap-2"><div><p className="eyebrow">Watch</p><h2 className="section-title mt-1">Video gallery</h2></div><span className="text-xs text-white/45">{videos.length} videos</span></div>
        {!videos.length && <p className="text-sm text-white/50">No uploaded videos yet.</p>}
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {videos.map(v => <div key={v.id} className={`flex items-center gap-3 rounded-2xl border p-3 transition ${playerUrl === v.public_url ? "border-pink-400/50 bg-pink-500/10" : "border-white/10 bg-white/[0.03]"}`}>
            <div className="grid h-12 w-16 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-violet-600/50 to-pink-500/40 text-xl">▶</div>
            <div className="min-w-0 flex-1"><b className="block truncate text-sm">{v.title}</b><small className="text-white/45">{Math.floor(v.duration_seconds / 60)}:{String(v.duration_seconds % 60).padStart(2, "0")} · {playerUrl === v.public_url ? "Playing" : "Uploaded video"}</small></div>
            <button type="button" className="btn2 !px-3 !py-2 text-xs" onClick={() => playVideo(v)}>{playerUrl === v.public_url ? "Selected" : "Play"}</button>
          </div>)}
        </div>
      </section>

      {pin && <a href={link(pin)} className="card flex gap-3 ring-2 ring-pink-500">
        {pin.photo_url && <img src={pin.photo_url} alt={pin.name} className="h-24 w-24 rounded-2xl object-cover" />}
        <div><b>📌 {pin.name}</b><p className="text-sm">Code {pin.code}</p><p className="text-2xl font-black text-pink-400">{peso(pin.price)}</p><p>{pin.stock} left</p></div></a>}
      <div className="grid grid-cols-2 gap-3">{products.map(p => <a key={p.id} href={link(p)} className="card !p-2">
        {p.photo_url && <img src={p.photo_url} alt={p.name} className="aspect-square w-full rounded-2xl object-cover" />}
        <b className="block">{p.code} {p.name}</b><span className="text-pink-400">{peso(p.price)}</span><small className="block">{p.stock ? `${p.stock} left` : "Sold out"}</small></a>)}</div>
      <section className="card space-y-2"><h2 className="font-bold">Live chat</h2>
        <div className="flex max-h-64 flex-col-reverse overflow-y-auto"><div>{chat.map(m => <p key={m.id} className="break-words"><b className="text-purple-300">{m.name}</b> {m.body}</p>)}</div></div>
        <form onSubmit={send} className="space-y-2">
          <input className="input" placeholder="Your name" maxLength={30} value={name} onChange={e => setName(e.target.value)} />
          <div className="flex gap-2"><input className="input" placeholder="Message" maxLength={200} value={body} onChange={e => setBody(e.target.value)} /><button className="btn2" disabled={chatBusy || !name.trim() || !body.trim()}>{chatBusy ? "Sending…" : "Send"}</button></div>
          {chatError && <p role="alert" className="text-sm text-pink-300">{chatError}</p>}
        </form></section>
    </main>
    <div className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-md bg-[#0f0a17]/95 p-3">
      {pin?.stock > 0 ? <a href={link(pin)} className="btn">MINE NOW {peso(pin.price)}</a> : <button className="btn" disabled>{pin ? "Sold out" : "Waiting for pinned item"}</button>}
    </div>
  </>);
}
