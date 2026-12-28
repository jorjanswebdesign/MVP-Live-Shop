"use client";
import { useCallback, useEffect, useState } from "react";
import Nav from "@/components/Nav";
import { supabase, upload, peso, embed } from "@/lib/supabase";
export default function Dashboard() {
  const [uid, setUid] = useState(""), [shop, setShop] = useState<any>(null);
  const [products, setProducts] = useState<any[]>([]), [orders, setOrders] = useState<any[]>([]);
  const [edit, setEdit] = useState<any>(null), [msg, setMsg] = useState("");
  const load = useCallback(async (id: string) => {
    const { data: s } = await supabase.from("mls_shops").select("*").eq("owner_id", id).maybeSingle();
    setShop(s || { owner_id: id, name: "", slug: "", live_title: "" });
    if (!s) return;
    const [p, o] = await Promise.all([
      supabase.from("mls_products").select("*").eq("shop_id", s.id).eq("archived", false).order("created_at"),
      supabase.from("mls_orders").select("*, mls_products(code,name)").eq("shop_id", s.id).order("created_at", { ascending: false })]);
    setProducts(p.data || []); setOrders(o.data || []);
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
      {field(shop, setShop, "live_url", "YouTube / Facebook Live URL or direct video link (MP4)")}
      <p className="text-xs leading-relaxed text-white/50">Paste a YouTube or Facebook Live URL, or a direct video file link (MP4, WebM, or MOV). Hosted videos play muted and loop while your live is on.</p>
      <button className="btn" onClick={() => !shop.is_live && !embed(shop.live_url) ? setMsg("Paste a valid YouTube, Facebook, or direct video URL.") : patch({ is_live: !shop.is_live, live_url: shop.live_url, live_title: shop.live_title })}>{shop.is_live ? "Stop live" : "Start live"}</button>
    </section>
    <section className="card space-y-4"><div><p className="eyebrow">03 · Catalog</p><h2 className="section-title mt-1">Products</h2><p className="mt-1 text-xs text-white/45">Add, pin, or update the items you sell.</p></div>
      {products.map(p => <div key={p.id} className="flex items-center gap-2 rounded-2xl border border-white/[0.06] bg-black/15 p-3 transition hover:border-white/15 hover:bg-white/[0.045]">
        <span className="flex-1">{p.code} {p.name}<br /><small>{peso(p.price)}, {p.stock} left</small></span>
        <button className="btn2" onClick={() => patch({ pinned_product_id: p.id })}>{shop.pinned_product_id === p.id ? "📌" : "Pin"}</button>
        <button className="btn2" onClick={() => setEdit(p)}>Edit</button>
        <button className="btn2" aria-label="Delete" onClick={() => run(supabase.from("mls_products").update({ archived: true }).eq("id", p.id))}>✕</button>
      </div>)}
      {!edit ? <button className="btn" onClick={() => setEdit({ shop_id: shop.id })}>Add product</button> : <div className="space-y-2">
        {field(edit, setEdit, "code", "Code")}{field(edit, setEdit, "name", "Name")}
        {field(edit, setEdit, "price", "Price", "number")}{field(edit, setEdit, "stock", "Stock", "number")}
        <input type="file" accept="image/*" aria-label="Photo" onChange={file("mls-public", u => setEdit((p: any) => ({ ...p, photo_url: u })))} />
        <button className="btn" onClick={async () => { if (await run(supabase.from("mls_products").upsert(edit))) setEdit(null); }}>Save product</button>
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
