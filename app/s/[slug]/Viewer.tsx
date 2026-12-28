"use client";
import { useCallback, useEffect, useState } from "react";
import Nav from "@/components/Nav";
import { supabase, embed, peso } from "@/lib/supabase";
export default function Viewer({ slug }: { slug: string }) {
  const [shop, setShop] = useState<any>(), [products, setProducts] = useState<any[]>([]);
  const [chat, setChat] = useState<any[]>([]), [name, setName] = useState(""), [body, setBody] = useState("");
  const [chatBusy, setChatBusy] = useState(false), [chatError, setChatError] = useState("");
  const load = useCallback(async () => {
    const { data: s } = await supabase.from("mls_shops").select("*").eq("slug", slug).maybeSingle();
    setShop(s); if (!s) return;
    const [p, m] = await Promise.all([
      supabase.from("mls_products").select("*").eq("shop_id", s.id).eq("archived", false).order("created_at"),
      supabase.from("mls_messages").select("*").eq("shop_id", s.id).order("created_at", { ascending: false }).limit(50)]);
    setProducts(p.data || []); setChat((m.data || []).reverse());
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
  if (shop === undefined) return <p className="p-4">Loading…</p>;
  if (!shop) return <p className="p-4">Shop not found. Check the link.</p>;
  const pin = products.find(p => p.id === shop.pinned_product_id);
  const src = shop.is_live ? embed(shop.live_url) : null;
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
    <div className="sticky top-0 z-20 aspect-video w-full bg-black">
      {src?.type === "video" ? <video src={src.src} autoPlay loop muted playsInline className="h-full w-full object-cover" />
        : src?.type === "iframe" ? <iframe src={src.src} title="Live video" className="h-full w-full" allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen />
        : <p className="grid h-full place-items-center text-white/60">Not live yet</p>}
    </div>
    <main className="space-y-4 p-4 pb-28">
      <div className="flex items-center justify-between"><h1 className="text-xl font-black">{shop.name}</h1><button className="btn2" onClick={share}>Share</button></div>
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
