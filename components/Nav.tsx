"use client";
import { useState } from "react";

export default function Nav() {
  const [open, set] = useState(false);
  const links = [["Home", "/"], ["How it works", "/#how-it-works"], ["Log in", "/login"]];
  return (
    <header className="relative z-20 flex items-center justify-between p-4">
      <a href="/" className="text-lg font-black tracking-tight">Live Shop</a>
      <button aria-label="Menu" aria-expanded={open} onClick={() => set(!open)} className="btn2 transition hover:bg-white/15">☰</button>
      {open && (
        <nav aria-label="Main navigation" className="absolute right-4 top-16 z-50 w-48 rounded-2xl border border-white/10 bg-[#221735] p-2 shadow-xl">
          {links.map(([label, href]) => (
            <a key={href} href={href} onClick={() => set(false)} className="block rounded-xl p-3 text-sm font-semibold transition hover:bg-white/10 hover:text-pink-200">{label}</a>
          ))}
        </nav>
      )}
    </header>
  );
}
