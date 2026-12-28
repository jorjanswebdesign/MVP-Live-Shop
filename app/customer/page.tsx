"use client";
import { useEffect, useState } from "react";
import Nav from "@/components/Nav";
import { supabase, peso } from "@/lib/supabase";

export default function CustomerDashboard() {
  const [user, setUser] = useState<any>(null);
  const [profile, setProfile] = useState<any>({ full_name: "", phone: "", avatar_url: "" });
  const [orders, setOrders] = useState<any[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    supabase.auth.getUser().then(async ({ data: { user: current } }) => {
      if (!active) return;
      if (!current) { window.location.href = "/customer/login?next=%2Fcustomer"; return; }
      setUser(current);
      const [p, o] = await Promise.all([
        supabase.from("mls_customer_profiles").select("*").eq("id", current.id).maybeSingle(),
        supabase.from("mls_orders")
          .select("id, qty, total, status, created_at, mls_products(name, code, photo_url), mls_shops(name, slug)")
          .eq("customer_id", current.id).order("created_at", { ascending: false }),
      ]);
      if (!active) return;
      setProfile(p.data || {
        full_name: current.user_metadata?.full_name || current.user_metadata?.name || "",
        phone: "",
        avatar_url: current.user_metadata?.avatar_url || current.user_metadata?.picture || "",
      });
      setOrders(o.data || []);
      if (o.error) setMessage("Order history could not be loaded: " + o.error.message);
      setLoading(false);
    });
    return () => { active = false; };
  }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || busy) return;
    setBusy(true); setMessage("");
    const { error } = await supabase.from("mls_customer_profiles").upsert({
      id: user.id,
      full_name: profile.full_name.trim(),
      phone: profile.phone.trim(),
      avatar_url: profile.avatar_url || null,
      updated_at: new Date().toISOString(),
    });
    setMessage(error ? error.message : "Your customer profile has been saved.");
    setBusy(false);
  };

  const uploadAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !user) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) {
      setMessage("Choose a JPG, PNG or WebP image up to 5 MB."); return;
    }
    setBusy(true); setMessage("Uploading profile photo…");
    const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
    const path = user.id + "/" + crypto.randomUUID() + "." + ext;
    const { error } = await supabase.storage.from("mls-customer-avatars").upload(path, file, { contentType: file.type, upsert: false });
    if (error) setMessage(error.message);
    else {
      const url = supabase.storage.from("mls-customer-avatars").getPublicUrl(path).data.publicUrl;
      setProfile((p: any) => ({ ...p, avatar_url: url }));
      setMessage("Photo uploaded. Save your profile to apply it.");
    }
    setBusy(false);
  };

  if (loading) return <><Nav /><main className="p-5"><div className="card">Loading your customer account…</div></main></>;
  return (
    <>
      <Nav />
      <main className="mx-auto max-w-2xl space-y-5 px-4 pb-24 pt-5">
        <section className="card space-y-3 bg-gradient-to-br from-violet-500/20 to-pink-500/10">
          <p className="eyebrow">Customer center</p>
          <h1 className="text-3xl font-black">My account</h1>
          <p className="text-sm text-white/60">Manage your profile and keep track of your Live Shop purchases.</p>
          <a className="btn" href="/">Explore Live Shops</a>
        </section>

        <section className="card space-y-4">
          <div><p className="eyebrow">01 · Personal details</p><h2 className="section-title mt-1">My profile</h2></div>
          <div className="flex items-center gap-4">
            {profile.avatar_url ? <img src={profile.avatar_url} alt="Profile" className="h-20 w-20 rounded-full border border-pink-300/30 object-cover" /> : <div className="grid h-20 w-20 place-items-center rounded-full bg-violet-500/30 text-3xl">👤</div>}
            <label className="btn2 cursor-pointer text-center text-sm">Upload profile photo<input className="sr-only" type="file" accept="image/jpeg,image/png,image/webp" onChange={uploadAvatar} disabled={busy} /></label>
          </div>
          <form onSubmit={save} className="space-y-3">
            <label className="block text-sm text-white/60">Full name<input className="input mt-1" value={profile.full_name || ""} onChange={e => setProfile((p: any) => ({ ...p, full_name: e.target.value }))} required maxLength={80} /></label>
            <label className="block text-sm text-white/60">Mobile number<input className="input mt-1" type="tel" value={profile.phone || ""} onChange={e => setProfile((p: any) => ({ ...p, phone: e.target.value }))} placeholder="09XXXXXXXXX" pattern="09[0-9]{9}" /></label>
            <label className="block text-sm text-white/60">Google email<input className="input mt-1 opacity-60" value={user?.email || ""} readOnly /></label>
            <button className="btn" disabled={busy}>{busy ? "Saving…" : "Save profile"}</button>
          </form>
          {message && <p role="status" className="text-sm text-pink-200">{message}</p>}
        </section>

        <section className="card space-y-4">
          <div><p className="eyebrow">02 · Purchase history</p><h2 className="section-title mt-1">My orders</h2></div>
          {!orders.length ? <p className="text-sm text-white/50">No purchases yet. Visit a live shop and tap MINE on a product to place your first order.</p> :
            orders.map(order => <article key={order.id} className="flex gap-3 rounded-2xl border border-white/10 bg-white/[0.035] p-3">
              {order.mls_products?.photo_url ? <img src={order.mls_products.photo_url} alt="" className="h-16 w-16 rounded-xl object-cover" /> : <div className="grid h-16 w-16 place-items-center rounded-xl bg-violet-500/20">🛍️</div>}
              <div className="min-w-0 flex-1">
                <b className="block truncate">{order.mls_products?.name || "Product order"}</b>
                <p className="text-xs text-white/50">{order.mls_shops?.name || "Live Shop"} · Qty {order.qty}</p>
                <p className="mt-1 text-sm font-bold text-pink-300">{peso(Number(order.total || 0))}</p>
                <p className="text-[11px] text-white/45">{new Date(order.created_at).toLocaleString("en-PH")}</p>
              </div>
              <span className="h-fit rounded-full border border-white/10 px-2 py-1 text-[10px] font-bold uppercase">{order.status}</span>
            </article>)
          }
        </section>
      </main>
    </>
  );
}
