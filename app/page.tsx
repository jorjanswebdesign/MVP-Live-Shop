import Nav from "@/components/Nav";

const steps = [
  ["01", "Create your shop", "Sign in with Google and get your own shareable shop link."],
  ["02", "Add products & go live", "Show your products beside your live video. Pin the item you are selling."],
  ["03", "Turn comments into orders", "Buyers tap to order, pay with GCash, and send their receipt."],
];

const plans = [
  { name: "Free", price: "₱0", detail: "Up to 10 products", note: "Start selling today" },
  { name: "Pro", price: "₱299", suffix: "/month", detail: "Unlimited products", note: "For growing sellers", featured: true },
];

export default function Home() {
  return (
    <>
      <Nav />
      <main className="space-y-16 px-4 pb-16 pt-5 sm:space-y-20">
        <section className="relative isolate overflow-hidden rounded-[2rem] border border-white/10 bg-white/[0.045] px-5 py-9 shadow-2xl shadow-purple-950/20 backdrop-blur-2xl sm:px-7 sm:py-12">
          <div className="pointer-events-none absolute -right-16 -top-20 -z-10 h-64 w-64 rounded-full bg-fuchsia-500/20 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -left-16 -z-10 h-56 w-56 rounded-full bg-violet-500/20 blur-3xl" />
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-pink-300/20 bg-pink-300/10 px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-pink-200">
            <span className="h-2 w-2 animate-pulse rounded-full bg-pink-400" /> Built for Filipino live sellers
          </div>
          <p className="eyebrow mb-3">Your live-selling home</p>
          <h1 className="max-w-xl text-[2.65rem] font-black leading-[1.04] tracking-tight sm:text-5xl">Go live. They tap MINE. <span className="bg-gradient-to-r from-fuchsia-300 to-pink-400 bg-clip-text text-transparent">You get paid.</span></h1>
          <p className="mt-5 max-w-sm text-sm leading-7 text-white/65 sm:text-base">
            One beautiful shop link for your live video, product list, customer chat and GCash orders.
          </p>
          <div className="mt-7 space-y-3">
            <a href="/login" className="btn">Create My Shop <span aria-hidden="true">↗</span></a>
            <p className="text-center text-xs text-white/45">Free forever for up to 10 products · No credit card needed</p>
          </div>
          <div className="mt-8 grid grid-cols-3 gap-2 border-t border-white/10 pt-5 text-center">
            <div><p className="text-lg font-black">01</p><p className="mt-1 text-[10px] text-white/45">One shop link</p></div>
            <div><p className="text-lg font-black">₱</p><p className="mt-1 text-[10px] text-white/45">GCash orders</p></div>
            <div><p className="text-lg font-black">LIVE</p><p className="mt-1 text-[10px] text-white/45">Video + products</p></div>
          </div>
        </section>

        <section id="how-it-works" className="scroll-mt-6 space-y-5">
          <div className="space-y-2"><p className="eyebrow">Simple from start to sale</p><h2 className="section-title">Everything in one shop link.</h2></div>
          <div className="space-y-3">
            {steps.map(([number, title, detail]) => (
              <div key={number} className="card group flex gap-4 transition duration-300 hover:-translate-y-1 hover:border-pink-300/25 hover:bg-white/[0.085]">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl border border-pink-300/20 bg-gradient-to-br from-violet-500/20 to-pink-500/20 text-sm font-black text-pink-200">{number}</span>
                <div className="space-y-1"><h3 className="font-bold">{title}</h3><p className="text-sm leading-relaxed text-white/55">{detail}</p></div>
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-5">
          <div className="space-y-2"><p className="eyebrow">Straightforward pricing</p><h2 className="section-title">Start free. Grow when ready.</h2></div>
          <div className="grid grid-cols-2 gap-3">
            {plans.map((plan) => (
              <div key={plan.name} className={`relative flex min-h-52 flex-col gap-4 rounded-3xl border p-4 backdrop-blur-xl transition duration-300 hover:-translate-y-1 ${plan.featured ? "border-pink-300/40 bg-gradient-to-b from-violet-500/20 to-pink-500/10 shadow-xl shadow-pink-950/20" : "border-white/10 bg-white/[0.045]"}`}>
                {plan.featured && <span className="absolute -top-3 right-3 rounded-full border border-pink-200/20 bg-gradient-to-r from-violet-600 to-pink-500 px-3 py-1 text-[9px] font-black uppercase tracking-wider">Recommended</span>}
                <div><h3 className="font-bold">{plan.name}</h3><p className="mt-3 text-2xl font-black tracking-tight">{plan.price}<span className="text-xs font-medium text-white/45">{plan.suffix || ""}</span></p><p className="mt-2 text-xs leading-relaxed text-white/55">{plan.detail}</p></div>
                <p className="mt-auto text-xs font-bold text-pink-200">{plan.note} ↗</p>
              </div>
            ))}
          </div>
          <p className="text-center text-xs text-white/40">No credit card needed to get started.</p>
        </section>

        <section className="card space-y-4 bg-gradient-to-br from-violet-500/15 to-pink-500/10 p-6 text-center">
          <p className="eyebrow">Your next sale starts here</p>
          <h2 className="text-2xl font-black">Ready to sell live?</h2>
          <p className="text-sm text-white/60">Create your shop and share one link with your buyers.</p>
          <a href="/login" className="btn">Create My Shop ↗</a>
        </section>
      </main>
    </>
  );
}