import Link from "next/link";
export default function AccessDeniedPage() {
  return <main className="flex min-h-screen items-center justify-center p-6"><div className="max-w-md rounded-xl border border-slate-200 bg-white p-8 text-center"><h1 className="text-xl font-bold">Access not configured</h1><p className="mt-2 text-sm text-slate-500">Your account is signed in, but it does not have a recognized application role. Ask your System Administrator to check the user_roles assignment.</p><Link className="mt-5 inline-block text-sm font-semibold text-blue-700" href="/login">Return to login</Link></div></main>;
}
