"use client";
import { use, useEffect, useState } from "react";
import { supabase, upload, peso } from "@/lib/supabase";

export default function Order({ params }: { params: Promise<{ slug: string; productId: string }> }) {
  const { slug, productId } = use(params);
  const [p, setP] = useState<any>(), [qty, setQty] = useState(1), [msg, setMsg] = useState("");
  const [loadingError, setLoadingError] = useState("");
  const [busy, setBusy] = useState(false), [done, setDone] = useState(false);
  const [customer, setCustomer] = useState<any>(null);
  const [buyerName, setBuyerName] = useState("");
  const [phone, setPhone] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([
      supabase.from("mls_products").select("*, mls_shops!mls_products_shop_id_fkey!inner(*)").eq("id", productId).eq("mls_shops.slug", slug).eq("archived", false).maybeSingle(),
      supabase.auth.getUser(),
    ]).then(async ([productResult, authResult]) => {
      if (!active) return;
      setP(productResult.data);
      if (productResult.error) setLoadingError("Could not load this product. Please refresh.");
      const current = authResult.data.user;
      if (!current) {
        window.location.href = "/customer/login?next=" + encodeURIComponent(window.location.pathname);
        return;
      }
      setCustomer(current);
      const { data: profile } = await supabase.from("mls_customer_profiles").select("full_name, phone").eq("id", current.id).maybeSingle();
      if (!active) return;
      setBuyerName(profile?.full_name || current.user_metadata?.full_name || current.user_metadata?.name || "");
      setPhone(profile?.phone || "");
    });
    return () => { active = false; };
  }, [slug, productId]);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault(); if (busy) return;
    if (!customer) { window.location.href = "/customer/login?next=" + encodeURIComponent(window.location.pathname); return; }
    setBusy(true); setMsg("");
    const f = new FormData(e.currentTarget);
    let receiptPath = "";
    try {
      if (!Number.isInteger(qty) || qty < 1 || qty > 10 || qty > p.stock) throw new Error("Please choose a valid quantity within available stock.");
      const receipt = f.get("receipt");
      if (!(receipt instanceof File) || receipt.size === 0) throw new Error("Please upload your GCash receipt.");
      if (!buyerName.trim()) throw new Error("Please enter your name.");
      if (!/^09[0-9]{9}$/.test(phone.trim())) throw new Error("Enter a valid Philippine mobile number.");
      receiptPath = await upload("mls-receipts", p.shop_id, receipt) as string;
      const { error } = await supabase.from("mls_orders").insert({
        shop_id: p.shop_id, product_id: p.id, buyer_name: buyerName.trim(),
        phone: phone.trim(), qty, receipt_path: receiptPath, customer_id: customer.id,
      });
      if (error) throw error;
      setDone(true);
    } catch (x: any) {
      if (receiptPath) await supabase.storage.from("mls-receipts").remove([receiptPath]);
      setMsg(x?.message || "Order could not be submitted. Please try again.");
    } finally { setBusy(false); }
  };

  if (p === undefined) return <p className="p-4">{loadingError || "Loading…"}</p>;
  if (!p) return <p className="p-4">Product not available.</p>;
  if (done) return <main className="mx-auto max-w-md space-y-4 p-4"><h1 className="text-2xl font-black">Order sent!</h1><p>The seller will verify your GCash receipt and update your order status.</p><a className="btn" href="/customer">View my customer dashboard</a><a className="block text-center text-pink-300" href={`/s/${slug}`}>Back to live shop</a></main>;
  return (<main className="mx-auto max-w-md space-y-4 p-4">
    <a href={`/s/${slug}`} className="text-pink-400">← Back to shop</a>
    <section className="card space-y-2">
      {p.photo_url && <img src={p.photo_url} alt={p.name} className="max-h-56 w-full rounded-2xl object-cover" />}
      <p className="eyebrow">Checkout</p><h1 className="text-2xl font-black">{p.code} {p.name}</h1>
      <p className="text-sm text-white/55">{p.description || "Order from this Live Shop seller."}</p>
      <p className="text-2xl font-black text-pink-400">{peso(p.price)}</p>
    </section>
    <form onSubmit={submit} className="card space-y-3">
      <p className="eyebrow">Customer details</p>
      <input className="input" name="name" placeholder="Your full name" value={buyerName} onChange={e => setBuyerName(e.target.value)} required maxLength={80} />
      <input className="input" name="phone" type="tel" placeholder="09XXXXXXXXX" pattern="09[0-9]{9}" value={phone} onChange={e => setPhone(e.target.value)} required />
      <label className="block text-sm text-white/70">Quantity<input className="input mt-1" type="number" aria-label="Quantity" min={1} max={Math.min(10, p.stock)} value={qty} onChange={e => setQty(Number(e.target.value))} required /></label>
      <p className="text-sm text-white/60">Available stock: {p.stock}</p>
      <div className="card text-center"><p>Pay with GCash</p><p className="text-3xl font-black">{peso(p.price * qty)}</p>
        {p.mls_shops.gcash_qr_url ? <img src={p.mls_shops.gcash_qr_url} alt="GCash QR" className="mx-auto mt-2 rounded-2xl" /> : <p>The seller has not added a QR yet.</p>}</div>
      <label className="block text-sm">Upload GCash receipt screenshot<input className="input mt-1" name="receipt" type="file" accept="image/jpeg,image/png,image/webp" required /></label>
      {msg && <p role="alert" className="text-sm text-pink-300">{msg}</p>}
      <button className="btn" disabled={busy || !p.stock || !p.mls_shops.gcash_qr_url}>{busy ? "Submitting order…" : "Submit order"}</button>
      <p className="text-center text-[11px] text-white/40">Your order will appear in your customer dashboard.</p>
    </form>
  </main>);
}
