import { redirect } from "next/navigation";
import { Activity } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { SetupForm } from "./setup-form";

export default async function SetupAccountPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?error=link");
  const meta = user.user_metadata ?? {};
  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-8">
        <div className="mb-6 flex items-center gap-3"><div className="rounded-lg bg-blue-700 p-3 text-white"><Activity size={24} /></div>
          <div><h1 className="text-xl font-bold text-slate-900">MSG Attendance</h1><p className="text-sm text-slate-500">Set up your account</p></div></div>
        <p className="mb-5 text-sm text-slate-600">Signed in as <span dir="ltr" className="font-medium">{user.email}</span>. Complete your profile and choose a password.</p>
        <SetupForm defaults={{ full_name: meta.full_name ?? "", job_title: meta.job_title ?? "", phone: meta.phone ?? "" }} />
      </div>
    </main>
  );
}
