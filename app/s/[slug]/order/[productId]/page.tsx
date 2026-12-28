"use client";
import { use, useEffect, useState } from "react";
import { supabase, upload, peso } from "@/lib/supabase";
export default function Order({ params }: { params: Promise<{ slug: string; productId: string }> }) {
  const { slug, productId } = use(params);
  const [p, setP] = useState<any>(), [qty, setQty] = useState(1), [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false), [done, setDone] = useState(false);
  useEffect(() => { supabase.from("mls_products").select("*, mls_shops!mls_products_shop_id_fkey!inner(*)").eq("id", productId).eq("mls_shops.slug", slug).eq("archived", false).maybeSingle().then(r => setP(r.data)); }, [slug, productId]);
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault(); setBusy(true); setMsg("");
    const f = new FormData(e.currentTarget);
    try {
      const receipt_path = await upload("mls-receipts", p.shop_id, f.get("receipt") as File);
      const { error } = await supabase.from("mls_orders").insert({ shop_id: p.shop_id, product_id: p.id, buyer_name: f.get("name"), phone: f.get("phone"), qty, receipt_path });
      if (error) throw error;
      setDone(true);
    } catch (x: any) { setMsg(x.message); }
    setBusy(false);
  };
  if (p === undefined) return <p className="p-4">Loading…</p>;
  if (!p) return <p className="p-4">Product not available.</p>;
  if (done) return <main className="space-y-4 p-4"><h1 className="text-2xl font-black">Order sent</h1><p>The seller will check your receipt and contact you.</p><a className="btn" href={`/s/${slug}`}>Back to live</a></main>;
  return (<main className="space-y-4 p-4">
    <a href={`/s/${slug}`} className="text-pink-400">Back</a>
    <h1 className="text-2xl font-black">{p.code} {p.name}</h1>
    <form onSubmit={submit} className="space-y-3">
      <input className="input" name="name" placeholder="Your name" required maxLength={80} />
      <input className="input" name="phone" type="tel" placeholder="09XXXXXXXXX" pattern="09[0-9]{9}" required />
      <input className="input" type="number" aria-label="Quantity" min={1} max={Math.min(10, p.stock)} value={qty} onChange={e => setQty(Number(e.target.value))} required />
      <div className="card text-center"><p>Pay with GCash</p><p className="text-3xl font-black">{peso(p.price * qty)}</p>
        {p.mls_shops.gcash_qr_url ? <img src={p.mls_shops.gcash_qr_url} alt="GCash QR" className="mx-auto mt-2 rounded-2xl" /> : <p>The seller has not added a QR yet.</p>}</div>
      <label className="block">Upload receipt screenshot<input className="input mt-1" name="receipt" type="file" accept="image/*" required /></label>
      {msg && <p role="alert" className="text-pink-300">{msg}</p>}
      <button className="btn" disabled={busy || !p.stock || !p.mls_shops.gcash_qr_url}>{busy ? "Sending…" : "Submit order"}</button>
    </form></main>);
}
