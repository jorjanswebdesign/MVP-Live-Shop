"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Nav from "@/components/Nav";
import { supabase, embed, peso } from "@/lib/supabase";

export default function Viewer({ slug }: { slug: string }) {
  const [shop, setShop] = useState<any>(), [products, setProducts] = useState<any[]>([]);
  const [playerUrl, setPlayerUrl] = useState("");
  const [playerTitle, setPlayerTitle] = useState("");
  const [audioEnabled, setAudioEnabled] = useState(false);
  const [selectedProductId, setSelectedProductId] = useState("");
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [chat, setChat] = useState<any[]>([]), [name, setName] = useState(""), [body, setBody] = useState("");
  const [chatBusy, setChatBusy] = useState(false), [chatError, setChatError] = useState("");

  const load = useCallback(async () => {
    const { data: s } = await supabase.from("mls_shops").select("*").eq("slug", slug).maybeSingle();
    setShop(s);
    if (!s) return;
    const [p, m] = await Promise.all([
      supabase.from("mls_products").select("*").eq("shop_id", s.id).eq("archived", false).order("created_at"),
      supabase.from("mls_messages").select("*").eq("shop_id", s.id).order("created_at", { ascending: false }).limit(50)
    ]);
    setProducts(p.data || []);
    setChat((m.data || []).reverse());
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
      .on("postgres_changes", on("mls_messages", `shop_id=eq.${shop.id}`), load).subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [shop?.id, load]);

  if (shop === undefined) return <p className="p-4">Loading shop…</p>;
  if (!shop) return <p className="p-4">Shop not found. Check the link.</p>;
  const pin = products.find(p => p.id === shop.pinned_product_id);
  const selected = products.find(p => p.id === selectedProductId) || pin || products.find(p => p.is_featured) || products[0];
  const src = embed(playerUrl);
  const selectedIsLive = Boolean(shop.is_live && playerUrl && playerUrl === shop.live_url);
  const link = (p: any) => `/s/${slug}/order/${p.id}`;
  const share = async () => {
    const data = { title: shop.live_title || shop.name, url: location.href };
    try { if (navigator.share) await navigator.share(data); else { await navigator.clipboard.writeText(data.url); alert("Link copied"); } } catch {}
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
    <main className="mx-auto max-w-5xl space-y-5 px-3 pb-32 pt-3 sm:px-5">
      <header className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          {shop.logo_url ? <img src={shop.logo_url} alt="" className="h-11 w-11 rounded-2xl border border-white/15 object-cover" /> : <div className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-violet-500 to-pink-500 text-xl font-black">L</div>}
          <div className="min-w-0"><p className="truncate text-lg font-black tracking-tight">{shop.name}</p><p className="text-[10px] font-bold uppercase tracking-[.2em] text-pink-300">Live Shop</p></div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <a
            href={selected ? link(selected) : "#products"}
            aria-label={selected ? "Open basket and order selected product" : "Browse products"}
            title="Shopping basket"
            className="relative grid h-11 w-11 place-items-center rounded-full border border-amber-300/50 bg-gradient-to-br from-yellow-300 via-amber-400 to-orange-400 text-2xl text-[#241400] shadow-lg shadow-amber-500/25 transition duration-200 hover:-translate-y-0.5 hover:scale-105 hover:shadow-amber-400/40 active:scale-95"
          >
            <span aria-hidden="true">🛒</span>
            {selected && <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full border-2 border-[#0b0712] bg-pink-500 px-1 text-[10px] font-black text-white">1</span>}
          </a>
          <button className="btn2 !rounded-full !px-4 !py-2 text-sm" onClick={share}>↗ Share</button>
        </div>
      </header>

      <section className="overflow-hidden rounded-[1.8rem] border border-violet-300/25 bg-gradient-to-br from-violet-950/70 via-black to-pink-950/50 shadow-2xl shadow-purple-950/40">
        <div className="relative aspect-video overflow-hidden bg-black">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_50%,rgba(124,58,237,.28),transparent_65%)]" />
          {src?.type === "video" ? <video ref={videoRef} key={src.src} src={src.src} autoPlay={shop.player_settings?.autoplay ?? true} loop={shop.player_settings?.loop ?? true} muted={!audioEnabled} controls={shop.player_settings?.controls ?? true} playsInline onLoadedMetadata={e => { e.currentTarget.playbackRate = shop.player_settings?.playbackRate ?? 1; }} className="relative z-[1] h-full w-full object-contain" />
            : src?.type === "iframe" ? <iframe key={src.src} src={src.src} title={playerTitle || "Shop video player"} className="relative z-[1] h-full w-full" allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen />
            : <div className="relative z-[1] grid h-full place-items-center text-center text-white/60"><div><div className="mb-2 text-4xl">▶</div><p>No video selected</p></div></div>}
          {selectedIsLive && <div className="absolute left-4 top-4 z-[2] inline-flex items-center gap-2 rounded-full border border-red-300/30 bg-red-600/90 px-3 py-1.5 text-xs font-black tracking-wider text-white shadow-lg"><span className="h-2 w-2 animate-pulse rounded-full bg-white" /> LIVE</div>}
          {playerTitle && <div className="absolute bottom-0 left-0 right-0 z-[2] bg-gradient-to-t from-black/90 to-transparent px-4 pb-3 pt-12"><p className="truncate text-sm font-bold text-white">{playerTitle}</p></div>}
        </div>
        <div className="border-t border-white/10 bg-[#100b18]/95 px-3 py-3">{src?.type === "video" && !audioEnabled ? <button type="button" onClick={() => { setAudioEnabled(true); void videoRef.current?.play(); }} className="w-full rounded-xl border border-pink-300/30 bg-gradient-to-r from-violet-500/30 to-pink-500/30 px-4 py-3 text-sm font-bold text-white shadow-lg transition hover:brightness-110">🔊 Enable audio</button> : <p className="text-center text-xs text-white/50">Watch the seller’s live showcase</p>}</div>
      </section>

      <section id="products" className="space-y-3">
        <div className="flex items-end justify-between gap-3"><div><p className="eyebrow">Shop the live</p><h2 className="section-title">Products</h2></div><span className="text-xs text-white/45">{products.length} item{products.length === 1 ? "" : "s"}</span></div>
        {products.length ? <div className="-mx-1 flex snap-x gap-3 overflow-x-auto px-1 pb-3">
          {products.map(p => <article key={p.id} className={`relative w-[68%] max-w-[245px] shrink-0 snap-start overflow-hidden rounded-2xl border bg-white/[0.045] p-2 text-left transition sm:w-[32%] ${selected?.id === p.id ? "border-pink-400/80 shadow-lg shadow-pink-950/30 ring-1 ring-pink-400/30" : "border-white/10 hover:border-white/25"}`}>
          <button type="button" onClick={() => setSelectedProductId(p.id)} aria-label={`View ${p.name} details`} className="block w-full text-left">
            <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-gradient-to-br from-violet-950 to-slate-950">{p.photo_url ? <img src={p.photo_url} alt={p.name} className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center text-3xl text-white/30">▧</div>}
              {(p.badge || p.is_featured) && <span className="absolute left-2 top-2 rounded-full bg-gradient-to-r from-violet-600 to-pink-500 px-2 py-1 text-[10px] font-bold">{p.badge || "Best Seller"}</span>}
              <span className="absolute bottom-2 right-2 rounded-full border border-white/20 bg-black/70 px-2 py-1 text-[10px]">{p.stock > 0 ? `${p.stock} left` : "Sold out"}</span>
            </div>
            <b className="mt-2 block truncate text-sm">{p.name}</b><span className="block truncate text-[11px] text-white/50">{p.code}</span><span className="mt-1 block text-lg font-black text-pink-400">{peso(p.price)}</span>
          </button>
          <a href={link(p)} aria-label={`Mine ${p.name}`} className={`mt-2 flex w-full items-center justify-center gap-2 rounded-xl border border-amber-300/30 bg-gradient-to-r from-yellow-300 to-amber-400 px-3 py-2.5 text-sm font-black text-[#241400] shadow-md shadow-amber-500/15 transition hover:-translate-y-0.5 hover:brightness-110 active:scale-[.98] ${p.stock <= 0 ? "pointer-events-none opacity-40" : ""}`}>{p.stock > 0 ? "🛒 MINE NOW" : "SOLD OUT"}</a>
        </article>)}
        </div> : <div className="card text-sm text-white/50">The seller has not added products yet.</div>}
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3"><div><h1 className="text-xl font-black tracking-tight sm:text-2xl">{shop.name}</h1><p className={`mt-1 text-xs font-bold ${shop.is_live ? "text-pink-300" : "text-white/45"}`}>{shop.is_live ? "● SELLER IS LIVE NOW" : "SELLER SHOP"}</p></div><button className="btn2 !rounded-full !px-4 !py-2 text-sm" onClick={share}>↗ Share</button></div>
        <div className="grid grid-cols-3 divide-x divide-white/10 rounded-2xl border border-white/10 bg-white/[0.035] py-3 text-center text-[11px] text-white/65"><div>♢ <span className="block mt-1">Verified seller</span></div><div>ϟ <span className="block mt-1">Instant response</span></div><div>⌁ <span className="block mt-1">Shop updates</span></div></div>
        {selected && <a href={link(selected)} className="group block overflow-hidden rounded-[1.6rem] border border-pink-300/40 bg-gradient-to-br from-pink-950/50 via-violet-950/40 to-black p-4 shadow-xl shadow-purple-950/30 transition hover:border-pink-300/70">
          <div className="flex items-center justify-between gap-2"><span className="text-xs font-bold uppercase tracking-wider text-pink-200">{selected.badge || (selected.is_featured ? "Featured product" : "Selected product")}</span><span className="rounded-full border border-emerald-300/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-bold text-emerald-300">{selected.stock > 0 ? "✓ In Stock" : "Sold Out"}</span></div>
          <div className="mt-3 flex gap-4">{selected.photo_url && <img src={selected.photo_url} alt={selected.name} className="h-28 w-28 shrink-0 rounded-2xl object-cover sm:h-36 sm:w-36" />}
            <div className="min-w-0 flex-1"><p className="text-xs text-white/50">Code {selected.code}</p><h2 className="mt-1 text-lg font-black">{selected.name}</h2><p className="mt-1 line-clamp-3 text-xs leading-relaxed text-white/65">{selected.description || "Available now from this seller."}</p><p className="mt-2 text-2xl font-black text-pink-400">{peso(selected.price)}</p></div>
          </div>
          <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3 text-xs"><span className="text-white/55">{selected.stock > 0 ? `${selected.stock} available` : "Currently unavailable"}</span><span className="font-bold text-pink-200">View details →</span></div>
        </a>}
      </section>

      <section className="card space-y-3"><div className="flex items-center justify-between"><h2 className="font-bold">Live chat</h2><span className="text-xs text-emerald-300">● Chat with seller</span></div>
        <div className="flex max-h-64 flex-col-reverse overflow-y-auto"><div className="space-y-2">{chat.map(m => <p key={m.id} className="break-words text-sm"><b className="text-purple-300">{m.name}</b> <span className="text-white/80">{m.body}</span></p>)}</div></div>
        <form onSubmit={send} className="space-y-2">
          <input className="input" placeholder="Your name" maxLength={30} value={name} onChange={e => setName(e.target.value)} />
          <div className="flex gap-2"><input className="input min-w-0" placeholder="Message…" maxLength={200} value={body} onChange={e => setBody(e.target.value)} /><button className="btn2" disabled={chatBusy || !name.trim() || !body.trim()}>{chatBusy ? "Sending…" : "Send"}</button></div>
          {chatError && <p role="alert" className="text-sm text-pink-300">{chatError}</p>}
        </form></section>
    </main>
    <div className="fixed inset-x-0 bottom-0 z-30 mx-auto flex max-w-5xl items-center gap-2 border-t border-white/10 bg-[#0f0a17]/95 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-xl">
      <a
        href={selected ? link(selected) : "#products"}
        aria-label="Open shopping basket"
        className="relative grid h-14 w-14 shrink-0 place-items-center rounded-2xl border border-amber-300/50 bg-gradient-to-br from-yellow-300 via-amber-400 to-orange-400 text-3xl text-[#241400] shadow-lg shadow-amber-500/25 transition hover:-translate-y-0.5 hover:brightness-110 active:scale-95"
      >
        <span aria-hidden="true">🛒</span>
        {selected && <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full border-2 border-[#0b0712] bg-pink-500 px-1 text-[10px] font-black text-white">1</span>}
      </a>
      {selected?.stock > 0 ? <a href={link(selected)} className="btn flex-1 !py-4">▣ MINE NOW <span className="mx-2 opacity-60">|</span> {peso(selected.price)}　›</a> : <button className="btn flex-1 !py-4" disabled>{selected ? "Sold out" : "Choose a product"}</button>}
    </div>
  </>);
}
