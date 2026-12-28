"use client";
import Nav from "@/components/Nav";
import { supabase } from "@/lib/supabase";
export default function Login() {
  return (<><Nav /><main className="space-y-4 p-4">
    <h1 className="text-3xl font-black">Open your shop</h1>
    <button className="btn" onClick={() => supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: location.origin + "/dashboard" } })}>Continue with Google</button>
  </main></>);
}
