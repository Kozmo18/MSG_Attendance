import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageTitle } from "@/components/page-title";
import { Card, Empty, QueryError, Stat, StatusBadge } from "@/components/ui";
import { fmtDateTime, fmtMinutes, fmtTime, isFriday, isStale, todayKhartoum } from "@/lib/time";
import type { AttendanceStatus } from "@/lib/types";
import Link from "next/link";

export default async function DashboardPage() {
  const { role } = await requireUser();
  const supabase = await createClient();
  const today = todayKhartoum();
  const canSeeGate = role !== "supervisor";

  const [emp, daily, inside, pending, pendingCorr] = await Promise.all([
    supabase.from("employees").select("code", { count: "exact", head: true }).eq("active", true),
    supabase.from("attendance_daily").select("employee_code,attendance_status,first_in,last_out,overtime_minutes,overtime_rate_multiplier,employees(name)").eq("work_date", today),
    canSeeGate ? supabase.from("inside_now").select("code,kind,name,role_or_institution,since").order("since", { ascending: false }) : Promise.resolve({ data: null, error: null }),
    ["system_admin", "hr_admin"].includes(role)
      ? supabase.from("holiday_requests").select("id", { count: "exact", head: true }).eq("review_status", "pending")
      : Promise.resolve({ count: null, error: null }),
    ["system_admin", "hr_admin"].includes(role)
      ? supabase.from("attendance_correction_requests").select("id", { count: "exact", head: true }).eq("review_status", "pending")
      : Promise.resolve({ count: null, error: null }),
  ]);

  const rows = (daily.data ?? []) as unknown as { employee_code: string; attendance_status: AttendanceStatus; first_in: string | null; last_out: string | null; overtime_minutes: number; employees: { name: string } | null }[];
  const count = (s: AttendanceStatus) => rows.filter((r) => r.attendance_status === s).length;
  const overtime = rows.reduce((a, r) => a + r.overtime_minutes, 0);
  const allInside = inside.data ?? [];
  const insideRows = allInside.filter((r) => !isStale(r.since));
  const forgotRows = allInside.filter((r) => isStale(r.since));
  const err = emp.error?.message ?? daily.error?.message ?? inside.error?.message;

  return (
    <>
      <PageTitle title="Overview" description={isFriday(today) ? "Friday: all attendance counts as overtime; no absences are generated." : "Today at the factory."} />
      {err && <QueryError message={err} />}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {canSeeGate && <Stat label="Inside now" value={insideRows.length} hint="Employees, visitors and contractors on site" />}
        <Stat label="Present today" value={count("present")} hint={`of ${emp.count ?? "—"} active employees`} />
        <Stat label="Need review" value={count("incomplete")} hint="Incomplete scan sequences" />
        <Stat label="Overtime today" value={fmtMinutes(overtime)} hint={isFriday(today) ? "Paid at 2×" : "Above 8 h, paid at 1.5×"} />
      </div>

      {typeof pending.count === "number" && pending.count > 0 && (
        <Link href="/leave" className="mt-4 block rounded-xl border border-amber-200 bg-amber-50 px-5 py-3 text-sm font-medium text-amber-900">
          {pending.count} holiday request{pending.count === 1 ? "" : "s"} waiting for review
        </Link>
      )}

      {forgotRows.length > 0 && (
        <Card title={`No sign-out recorded (${forgotRows.length})`} className="mt-4">
          <ul className="divide-y divide-slate-100">
            {forgotRows.slice(0, 10).map((r) => (
              <li key={`${r.kind}-${r.code}`} className="flex items-center justify-between px-5 py-2.5 text-sm">
                <span><span dir="auto" className="font-medium text-slate-800">{r.name}</span><span className="ml-2 text-xs text-slate-400">{r.kind}</span></span>
                <span className="num text-slate-500">IN {fmtDateTime(r.since)}</span>
              </li>
            ))}
          </ul>
          {role === "system_admin" && <p className="border-t border-slate-100 px-5 py-3 text-xs text-slate-500">Close these on the Scan station page by recording the time they left.</p>}
        </Card>
      )}

      {typeof pendingCorr.count === "number" && pendingCorr.count > 0 && (
        <Link href="/corrections" className="mt-4 block rounded-xl border border-amber-200 bg-amber-50 px-5 py-3 text-sm font-medium text-amber-900">
          {pendingCorr.count} attendance correction request{pendingCorr.count === 1 ? "" : "s"} from supervisors waiting for review
        </Link>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        {canSeeGate && (
          <Card title="On site now">
            {insideRows.length === 0 ? <Empty>Nobody is checked in.</Empty> : (
              <ul className="divide-y divide-slate-100">
                {insideRows.slice(0, 12).map((r) => (
                  <li key={`${r.kind}-${r.code}`} className="flex items-center justify-between px-5 py-2.5 text-sm">
                    <span><span dir="auto" className="font-medium text-slate-800">{r.name}</span><span className="ml-2 text-xs text-slate-400">{r.kind}</span></span>
                    <span className="num text-slate-500">{fmtTime(r.since)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        )}
        <Card title="Today's attendance">
          {rows.length === 0 ? <Empty>No attendance records yet today.</Empty> : (
            <ul className="divide-y divide-slate-100">
              {rows.slice(0, 12).map((r) => (
                <li key={r.employee_code} className="flex items-center justify-between px-5 py-2.5 text-sm">
                  <span dir="auto" className="font-medium text-slate-800">{r.employees?.name ?? r.employee_code}</span>
                  <span className="flex items-center gap-3"><span className="num text-slate-500">{fmtTime(r.first_in)}</span><StatusBadge status={r.attendance_status} /></span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
