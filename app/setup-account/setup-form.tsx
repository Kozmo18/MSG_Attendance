"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { btnCls, inputCls } from "@/components/ui";

export function SetupForm({ defaults }: { defaults: { full_name: string; job_title: string; phone: string } }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const password = String(f.get("password"));
    if (password.length < 8) return setError("Password must be at least 8 characters.");
    if (password !== String(f.get("confirm"))) return setError("Passwords do not match.");
    setBusy(true); setError("");
    const supabase = createClient();
    const { error } = await supabase.auth.updateUser({
      password,
      data: { full_name: String(f.get("full_name")).trim(), job_title: String(f.get("job_title")).trim(), phone: String(f.get("phone")).trim(), needs_setup: false },
    });
    if (error) { setError(error.message); setBusy(false); return; }
    router.replace("/dashboard");
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <label className="block text-sm font-medium text-slate-700">Full name<input name="full_name" required dir="auto" defaultValue={defaults.full_name} className={inputCls} /></label>
      <label className="block text-sm font-medium text-slate-700">Job title<input name="job_title" required dir="auto" defaultValue={defaults.job_title} className={inputCls} placeholder="e.g. HR Officer, Production Supervisor" /></label>
      <label className="block text-sm font-medium text-slate-700">Phone (optional)<input name="phone" type="tel" dir="ltr" defaultValue={defaults.phone} className={inputCls} /></label>
      <label className="block text-sm font-medium text-slate-700">Password<input name="password" type="password" required minLength={8} autoComplete="new-password" className={inputCls} /></label>
      <label className="block text-sm font-medium text-slate-700">Confirm password<input name="confirm" type="password" required minLength={8} autoComplete="new-password" className={inputCls} /></label>
      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <button disabled={busy} className={`${btnCls} w-full py-3`}>{busy && <Loader2 size={16} className="animate-spin" />}Finish setup</button>
    </form>
  );
}
