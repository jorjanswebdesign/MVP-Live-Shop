import Nav from "@/components/Nav";

const steps = [
  ["01", "Create your shop", "Sign in with Google and set up your shop link."],
  ["02", "Add products & go live", "Show your products while you stream."],
  ["03", "Buyers tap → pay with GCash", "Customers order from your page and send payment."],
];

const plans = [
  { name: "Free", price: "₱0", detail: "Up to 10 products", note: "Start free" },
  { name: "Pro", price: "₱299/mo", detail: "Unlimited products", note: "Go Pro", featured: true },
];

export default function Home() {
  return (
    <>
      <Nav />
      <main className="space-y-12 px-4 pb-12 pt-5">
        <section className="space-y-5 py-8">
          <p className="text-xs font-bold uppercase tracking-[0.24em] text-pink-300">Your live-selling home</p>
          <h1 className="text-4xl font-black leading-[1.08] sm:text-5xl">Go live. They tap MINE. You get paid.</h1>
          <p className="max-w-sm text-base leading-relaxed text-white/70">
            Bring your live video, product list, customer chat and GCash orders together in one easy-to-share shop link.
          </p>
          <div className="space-y-2 pt-1">
            <a href="/login" className="btn transition hover:brightness-110">Create My Shop</a>
            <p className="text-center text-xs text-white/45">Free forever for up to 10 products · No credit card needed</p>
          </div>
        </section>

        <section id="how-it-works" className="scroll-mt-6 space-y-4">
          <div className="space-y-1">
            <p className="text-xs font-bold uppercase tracking-widest text-purple-300">Simple from start to sale</p>
            <h2 className="text-2xl font-black">How it works</h2>
          </div>
          <div className="space-y-3">
            {steps.map(([number, title, detail]) => (
              <div key={number} className="card flex gap-4 border border-white/5 transition duration-200 hover:-translate-y-0.5 hover:border-pink-400/30 hover:bg-white/[0.07]">
                <span className="pt-0.5 text-sm font-black text-pink-300">{number}</span>
                <div className="space-y-1">
                  <h3 className="font-bold">{title}</h3>
                  <p className="text-sm leading-relaxed text-white/60">{detail}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-4">
          <div className="space-y-1">
            <p className="text-xs font-bold uppercase tracking-widest text-purple-300">Straightforward pricing</p>
            <h2 className="text-2xl font-black">Start free. Grow when ready.</h2>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {plans.map((plan) => (
              <div key={plan.name} className={`relative flex flex-col gap-3 rounded-3xl border p-4 transition duration-200 hover:-translate-y-1 hover:bg-white/[0.08] ${plan.featured ? "border-pink-400/60 bg-gradient-to-b from-purple-500/20 to-pink-500/10 shadow-lg shadow-pink-950/20" : "border-white/10 bg-white/5"}`}>
                {plan.featured && <span className="absolute -top-3 right-3 rounded-full bg-gradient-to-r from-purple-600 to-pink-500 px-3 py-1 text-[10px] font-black uppercase tracking-wide">Recommended</span>}
                <div>
                  <h3 className="font-bold">{plan.name}</h3>
                  <p className="mt-2 text-2xl font-black tracking-tight">{plan.price}</p>
                  <p className="mt-1 min-h-10 text-xs leading-relaxed text-white/60">{plan.detail}</p>
                </div>
                <p className={`mt-auto text-xs font-bold ${plan.featured ? "text-pink-200" : "text-purple-200"}`}>{plan.note} ↗</p>
              </div>
            ))}
          </div>
          <p className="text-center text-xs text-white/40">No credit card needed to get started.</p>
        </section>

        <section className="space-y-3 rounded-3xl border border-white/10 bg-white/[0.04] p-5 text-center">
          <h2 className="text-2xl font-black">Ready to sell live?</h2>
          <p className="text-sm text-white/60">Create your shop and share one link with your buyers.</p>
          <a href="/login" className="btn transition hover:brightness-110">Create My Shop</a>
        </section>
      </main>
    </>
  );
}
