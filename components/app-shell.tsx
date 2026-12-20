import { Activity } from "lucide-react";
import type { AppRole } from "@/lib/auth";
import { navigation } from "@/lib/navigation";
import { LogoutButton } from "@/components/logout-button";
import { NavLinks } from "@/components/nav-links";
import { fmtDate, todayKhartoum } from "@/lib/time";
import { ScanLookup } from "@/components/scan-lookup";

const roleLabels: Record<AppRole, string> = {
  system_admin: "System Administrator",
  hr_admin: "HR Administrator",
  supervisor: "Supervisor",
  gatekeeper: "Gatekeeper",
};

<<<<<<< HEAD
export function AppShell({ children, role, email, name }: { children: React.ReactNode; role: AppRole; email: string; name?: string }) {
=======
export function AppShell({ children, role, email }: { children: React.ReactNode; role: AppRole; email: string }) {
>>>>>>> d328ae022601ce40b31a090d1ad3ceff9f517666
  const items = navigation.filter((item) => item.roles.includes(role));
  return (
    <div className="min-h-screen md:flex">
      <aside className="flex w-full flex-col border-b border-slate-200 bg-white md:fixed md:inset-y-0 md:w-60 md:border-b-0 md:border-r">
        <div className="flex items-center gap-3 px-5 py-5">
          <div className="rounded-lg bg-blue-700 p-2 text-white"><Activity size={20} /></div>
          <div><p className="font-bold leading-tight text-slate-900">MSG Attendance</p><p className="text-xs text-slate-500">Factory P2</p></div>
        </div>
        <div className="px-3 pb-4"><NavLinks items={items} /></div>
        <div className="mt-auto border-t border-slate-100 p-4">
<<<<<<< HEAD
          {name && <p dir="auto" className="px-2 text-sm font-semibold text-slate-900">{name}</p>}
          <p className="px-2 text-xs font-medium text-slate-600">{roleLabels[role]}</p>
=======
          <p className="px-2 text-xs font-semibold text-slate-700">{roleLabels[role]}</p>
>>>>>>> d328ae022601ce40b31a090d1ad3ceff9f517666
          <p className="mb-2 truncate px-2 text-xs text-slate-500" dir="ltr">{email}</p>
          <LogoutButton />
        </div>
      </aside>
      <main className="min-w-0 flex-1 md:ml-60">
        <header className="flex h-14 items-center justify-between border-b border-slate-200 bg-white px-5 md:px-8">
          <p className="text-sm font-semibold text-slate-800">Production · Khartoum</p>
          <div className="flex items-center gap-4">{role !== "gatekeeper" && <ScanLookup />}<p className="num hidden text-sm text-slate-500 sm:block">{fmtDate(todayKhartoum())}</p></div>
        </header>
        <div className="mx-auto max-w-6xl p-5 md:p-8">{children}</div>
      </main>
    </div>
  );
}
