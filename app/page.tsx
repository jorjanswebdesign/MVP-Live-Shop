import Nav from "@/components/Nav";
export default function Home() {
  return (<><Nav /><main className="space-y-4 p-4">
    <h1 className="text-4xl font-black leading-tight">Go live. They tap MINE. You get paid.</h1>
    <p className="text-white/70">One link for your video, products, chat and GCash orders.</p>
    <a href="/login" className="btn">Create My Shop</a>
    {[["Free","₱0","Up to 10 products"],["Pro","₱299/mo","Unlimited products"]].map(([n,p,d]) =>
      <div key={n} className="card"><b>{n}</b><p className="text-3xl font-black">{p}</p><p className="text-white/60">{d}</p></div>)}
  </main></>);
}
