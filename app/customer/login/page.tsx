"use client";
import Nav from "@/components/Nav";
import { supabase } from "@/lib/supabase";

export default function CustomerLogin() {
  const signIn = async () => {
    const requested = new URLSearchParams(window.location.search).get("next") || "/customer";
    const next = requested.startsWith("/") && !requested.startsWith("//") ? requested : "/customer";
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: window.location.origin + next,
        queryParams: { prompt: "select_account" },
      },
    });
    if (error) alert(error.message);
  };

  return (
    <>
      <Nav />
      <main className="mx-auto max-w-md space-y-5 px-4 py-10">
        <section className="card space-y-4 text-center">
          <div className="mx-auto grid h-16 w-16 place-items-center rounded-3xl bg-gradient-to-br from-violet-500 to-pink-500 text-3xl">🛍️</div>
          <p className="eyebrow">Customer account</p>
          <h1 className="text-3xl font-black">Sign in to shop</h1>
          <p className="text-sm leading-relaxed text-white/60">Use your Google account to place orders, track purchases and manage your customer profile.</p>
          <button className="btn" onClick={signIn}>Continue with Google</button>
          <a href="/" className="block text-sm text-pink-300">Back to Live Shop</a>
        </section>
      </main>
    </>
  );
}
