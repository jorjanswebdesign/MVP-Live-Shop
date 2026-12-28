"use client";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

export default function Nav() {
  const [open, setOpen] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSignedIn(!!data.session));
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setSignedIn(!!session);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const logout = async () => {
    if (signingOut) return;
    setSigningOut(true);
    const { error } = await supabase.auth.signOut();
    setSigningOut(false);
    if (error) {
      alert("Could not log out. Please try again.");
      return;
    }
    setOpen(false);
    location.href = "/";
  };

  const links = signedIn
    ? [["Home", "/"], ["How it works", "/#how-it-works"], ["My shop", "/dashboard"], ["Customer account", "/customer"]]
    : [["Home", "/"], ["How it works", "/#how-it-works"], ["Customer sign in", "/customer/login"], ["Seller log in", "/login"]];

  return (
    <header className="sticky top-0 z-40 flex items-center justify-between border-b border-white/[0.06] bg-[#0b0712]/75 px-4 py-3 backdrop-blur-2xl">
      <a href="/" className="group flex items-center gap-2 text-lg font-black tracking-tight"><span className="grid h-8 w-8 place-items-center rounded-xl bg-gradient-to-br from-violet-500 to-pink-500 text-sm shadow-lg shadow-purple-950/40 transition duration-300 group-hover:rotate-6 group-hover:scale-105">L</span><span>Live <span className="text-pink-300">Shop</span></span></a>
      <button aria-label="Menu" aria-expanded={open} onClick={() => setOpen(!open)} className="btn2 border-white/10 bg-white/[0.06] transition hover:rotate-3 hover:bg-white/15">☰</button>
      {open && (
        <nav aria-label="Main navigation" className="absolute right-4 top-14 z-50 w-52 rounded-2xl border border-white/10 bg-[#171020]/95 p-2 shadow-2xl shadow-black/40 backdrop-blur-2xl">
          {links.map(([label, href]) => (
            <a key={href} href={href} onClick={() => setOpen(false)} className="block rounded-xl p-3 text-sm font-semibold transition hover:bg-white/10 hover:text-pink-200">{label}</a>
          ))}
          {signedIn && (
            <button type="button" onClick={logout} disabled={signingOut} className="block w-full rounded-xl p-3 text-left text-sm font-semibold text-pink-300 transition hover:bg-white/10 disabled:opacity-50">
              {signingOut ? "Logging out…" : "Log out"}
            </button>
          )}
        </nav>
      )}
    </header>
  );
}
