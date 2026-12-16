"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Activity, Eye, EyeOff, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      router.replace("/dashboard");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to sign in.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-8">
        <div className="mb-8 flex items-center gap-3"><div className="rounded-lg bg-blue-700 p-3 text-white"><Activity size={24}/></div><div><h1 className="text-xl font-bold text-slate-900">MSG Attendance</h1><p className="text-sm text-slate-500">P2 Food Factory</p></div></div>
        <h2 className="text-2xl font-bold text-slate-900">Sign in</h2>
        <p className="mt-1 text-sm text-slate-500">Use the account your administrator created for you.</p>
        <form onSubmit={submit} className="mt-7 space-y-5">
          <div><label htmlFor="email" className="mb-1.5 block text-sm font-medium text-slate-700">Email address</label><input id="email" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100" placeholder="name@company.com" dir="ltr"/></div>
          <div><label htmlFor="password" className="mb-1.5 block text-sm font-medium text-slate-700">Password</label><div className="relative"><input id="password" type={showPassword ? "text" : "password"} autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2.5 pr-11 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100" placeholder="Enter your password"/><button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? "Hide password" : "Show password"} className="absolute right-3 top-3 text-slate-400">{showPassword ? <EyeOff size={18}/> : <Eye size={18}/>}</button></div></div>
          {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          <button disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60">{busy && <Loader2 size={17} className="animate-spin"/>}{busy ? "Signing in..." : "Sign in"}</button>
        </form>
        <p className="mt-6 text-center text-xs text-slate-400">Access is managed by your MSG system administrator.</p>
      </div>
    </main>
  );
}
