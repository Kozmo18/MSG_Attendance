import Link from "next/link";

export function ReportTabs({ active }: { active: "summary" | "overtime" }) {
  const cls = (on: boolean) => `rounded-lg px-4 py-2 text-sm font-medium ${on ? "bg-blue-700 text-white" : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"}`;
  return (
    <div className="mb-5 flex gap-2" role="navigation" aria-label="Reports">
      <Link href="/reports" className={cls(active === "summary")} aria-current={active === "summary" ? "page" : undefined}>Attendance</Link>
      <Link href="/reports/overtime" className={cls(active === "overtime")} aria-current={active === "overtime" ? "page" : undefined}>Overtime</Link>
    </div>
  );
}
