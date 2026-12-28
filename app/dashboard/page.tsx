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
  if (!shop) return <p className="p-4">Loading…</p>;
  return (<><Nav /><main className="space-y-4 p-4 pb-20">
    {msg && <p role="status" className="card">{msg}</p>}
    <section className="card space-y-3"><h2 className="font-bold">Shop settings</h2>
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
    <section className="card space-y-3"><h2 className="font-bold">Live {shop.is_live && "🔴"}</h2>
      {field(shop, setShop, "live_title", "Live title")}
      {field(shop, setShop, "live_url", "YouTube / Facebook Live URL or direct video link (MP4)")}
      <p className="text-xs leading-relaxed text-white/50">Paste a YouTube or Facebook Live URL, or a direct video file link (MP4, WebM, or MOV). Hosted videos play muted and loop while your live is on.</p>
      <button className="btn" onClick={() => !shop.is_live && !embed(shop.live_url) ? setMsg("Paste a valid YouTube, Facebook, or direct video URL.") : patch({ is_live: !shop.is_live, live_url: shop.live_url, live_title: shop.live_title })}>{shop.is_live ? "Stop live" : "Start live"}</button>
    </section>
    <section className="card space-y-3"><h2 className="font-bold">Products</h2>
      {products.map(p => <div key={p.id} className="flex items-center gap-2">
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
    <section className="card space-y-3"><h2 className="font-bold">Orders</h2>
      {!orders.length && <p className="text-white/60">No orders yet. Share your link and go live.</p>}
      {orders.map(o => <div key={o.id} className="rounded-2xl bg-white/5 p-3">
        <b>{o.qty}× {o.mls_products?.code} {o.mls_products?.name}</b>
        <p>{o.buyer_name}, {o.phone}</p><p>{peso(o.total)}, {o.status}</p>
        <div className="mt-2 flex gap-2">
          <button className="btn2" onClick={() => receipt(o.receipt_path)}>Receipt</button>
          {o.status === "pending" && ["paid", "cancelled"].map(s => <button key={s} className="btn2" onClick={() => run(supabase.from("mls_orders").update({ status: s }).eq("id", o.id))}>{s === "paid" ? "Mark paid" : "Cancel"}</button>)}
        </div></div>)}
    </section></>}
  </main></>);
}
