"use client";
import { useState } from "react";
export default function Nav() {
  const [open, set] = useState(false);
  return (<header className="relative flex items-center justify-between p-4">
    <a href="/" className="text-lg font-black">Live Shop</a>
    <button aria-label="Menu" aria-expanded={open} onClick={() => set(!open)} className="btn2">☰</button>
    {open && <nav className="absolute right-4 top-16 z-50 w-48 rounded-2xl bg-[#221735] p-2">
      {[["Home","/"],["My shop","/dashboard"],["Log in","/login"]].map(([t,h]) => <a key={h} href={h} className="block p-3">{t}</a>)}
    </nav>}
  </header>);
}
