import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { payrollStartDay } from "@/lib/payroll";
import { createClient } from "@/lib/supabase/server";
import { PageTitle } from "@/components/page-title";
import { btnGhost, Card, Denied, Empty, inputCls, QueryError, Stat, tdCls, thCls } from "@/components/ui";
import { fmtMinutes, isValidDate, monthBounds, periodOf, todayKhartoum } from "@/lib/time";

type Summary = { employee_code: string; employee_name: string; position_name: string; days_present: number; days_late: number; days_absent: number; worked_minutes: number; regular_minutes: number; overtime_minutes: number };

export default async function HrDashboard({ searchParams }: { searchParams: Promise<{ from?: string; to?: string; position?: string }> }) {
  const { role } = await requireUser();
  if (!["system_admin", "hr_admin"].includes(role)) return <Denied what="the HR dashboard" />;
  const sp = await searchParams;
  const today = todayKhartoum();
  const startDay = await payrollStartDay();
  const to = isValidDate(sp.to) ? sp.to : today;
  const from = isValidDate(sp.from) && sp.from <= to ? sp.from : monthBounds(periodOf(to, startDay), startDay).first;
  const position = sp.position ?? "";

  const supabase = await createClient();
  const [emps, daily, snaps, leaves, holiday, sum, pending] = await Promise.all([
    supabase.from("employees").select("code,role").eq("active", true),
    supabase.from("attendance_daily").select("employee_code,first_in,attendance_status").eq("work_date", today),
    supabase.from("attendance_snapshots").select("employee_code,classification").eq("work_date", today),
    supabase.from("employee_leaves").select("employee_code,leave_type").lte("start_date", today).gte("end_date", today),
    supabase.from("official_holidays").select("name").eq("holiday_date", today).maybeSingle(),
    supabase.rpc("attendance_summary", { p_from: from, p_to: to }),
    supabase.from("holiday_requests").select("id", { count: "exact", head: true }).eq("review_status", "pending"),
  ]);
  const error = emps.error ?? daily.error ?? snaps.error ?? leaves.error ?? holiday.error ?? sum.error ?? pending.error;

  const positions = [...new Set((emps.data ?? []).map((e) => e.role).filter(Boolean))].sort();
  const team = (emps.data ?? []).filter((e) => !position || e.role === position);
  const codes = new Set(team.map((e) => e.code));
  const inCount = (daily.data ?? []).filter((d) => codes.has(d.employee_code) && d.first_in).length;
  const snap = (c: string) => (snaps.data ?? []).filter((s) => codes.has(s.employee_code) && s.classification === c).length;
  const onLeave = (t: string) => (leaves.data ?? []).filter((l) => codes.has(l.employee_code) && l.leave_type === t).length;

  const rows = ((sum.data ?? []) as Summary[]).filter((r) => !position || r.position_name === position).sort((a, b) => Number(b.worked_minutes) - Number(a.worked_minutes));
  const total = (k: keyof Summary) => rows.reduce((a, r) => a + Number(r[k]), 0);
  const max = Math.max(1, ...rows.map((r) => Number(r.worked_minutes)));
  const attendance = Math.round((100 * total("days_present")) / Math.max(1, total("days_present") + total("days_absent")));

  return (
    <>
      <PageTitle title="HR dashboard" description={holiday.data ? `Today is a holiday: ${holiday.data.name}` : "Today and the selected period."}>
        <form className="flex flex-wrap items-center gap-2">
          <select name="position" defaultValue={position} className={`${inputCls} w-auto`} aria-label="Category"><option value="">All employees</option>{positions.map((p) => <option key={p}>{p}</option>)}</select>
          <input type="date" name="from" defaultValue={from} className={`${inputCls} w-auto`} aria-label="From" />
          <input type="date" name="to" defaultValue={to} className={`${inputCls} w-auto`} aria-label="To" />
          <button className={btnGhost}>Apply</button>
          <Link className={btnGhost} href="/reports/pdf">PDF reports</Link>
        </form>
      </PageTitle>
      {error && <QueryError message={error.message} />}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Active employees" value={team.length} />
        <Stat label="Checked in today" value={inCount} />
        <Stat label="Late today" value={snap("late")} hint="From the cutoff snapshot" />
        <Stat label="Absent today" value={snap("absent") + snap("expected_absence")} hint="From the cutoff snapshot" />
        <Stat label="On annual leave" value={onLeave("holiday")} />
        <Stat label="On sick leave" value={onLeave("sick_leave")} />
        <Stat label="On official holiday" value={holiday.data ? team.length : 0} />
        <Stat label="Pending leave requests" value={pending.count ?? 0} hint="All categories" />
        <Stat label="Regular hours" value={fmtMinutes(total("regular_minutes"))} />
        <Stat label="Overtime hours" value={fmtMinutes(total("overtime_minutes"))} />
        <Stat label="Average per employee" value={fmtMinutes(rows.length ? Math.round(total("worked_minutes") / rows.length) : 0)} />
        <Stat label="Attendance" value={`${attendance}%`} />
      </div>

      <Card title="Working hours by employee" className="mt-6">
        {rows.length === 0 ? <Empty>No records in this period.</Empty> : (
          <div className="overflow-x-auto"><table className="w-full">
            <thead className="border-b border-slate-100"><tr><th className={thCls}>Employee</th><th className={thCls}>Worked</th><th className={thCls}></th><th className={thCls}>Overtime</th><th className={thCls}>Late</th><th className={thCls}>Absent</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => (
                <tr key={r.employee_code}>
                  <td className={tdCls}><Link className="underline" dir="auto" href={`/employees/${r.employee_code}`}>{r.employee_name}</Link></td>
                  <td className={`${tdCls} num`}>{fmtMinutes(Number(r.worked_minutes))}</td>
                  <td className={`${tdCls} w-1/3`}><div className="h-2 rounded bg-blue-600" style={{ width: `${(100 * Number(r.worked_minutes)) / max}%` }} /></td>
                  <td className={`${tdCls} num`}>{fmtMinutes(Number(r.overtime_minutes))}</td>
                  <td className={`${tdCls} num`}>{r.days_late}</td>
                  <td className={`${tdCls} num`}>{r.days_absent}</td>
                </tr>
              ))}
            </tbody></table></div>
        )}
      </Card>
    </>
  );
}
