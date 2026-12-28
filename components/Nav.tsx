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
    ? [["Home", "/"], ["How it works", "/#how-it-works"], ["My shop", "/dashboard"]]
    : [["Home", "/"], ["How it works", "/#how-it-works"], ["Log in", "/login"]];

  return (
    <header className="relative z-20 flex items-center justify-between p-4">
      <a href="/" className="text-lg font-black tracking-tight">Live Shop</a>
      <button aria-label="Menu" aria-expanded={open} onClick={() => setOpen(!open)} className="btn2 transition hover:bg-white/15">☰</button>
      {open && (
        <nav aria-label="Main navigation" className="absolute right-4 top-16 z-50 w-48 rounded-2xl border border-white/10 bg-[#221735] p-2 shadow-xl">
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
