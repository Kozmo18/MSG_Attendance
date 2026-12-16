import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageTitle } from "@/components/page-title";
import { btnGhost, Card, Denied, Empty, inputCls, QueryError, StatusBadge, tdCls, thCls } from "@/components/ui";
import { addDays, currentMonth, fmtMinutes, fmtTime, isFriday, isValidDate, isValidMonth, monthBounds, monthLabel, paidMinutes, shiftMonth, todayKhartoum } from "@/lib/time";
import { ReportTabs } from "@/components/report-tabs";
import Link from "next/link";
import type { DailyRow } from "@/lib/types";
import { CsvButton } from "./csv-button";

function lastFriday(today: string) {
  let d = today;
  while (!isFriday(d)) d = addDays(d, -1);
  return d;
}

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ m?: string; emp?: string; friday?: string }> }) {
  const { role } = await requireUser();
  if (role === "gatekeeper") return <Denied what="reports" />;
  const sp = await searchParams;
  const today = todayKhartoum();
  const month = isValidMonth(sp.m) ? sp.m : currentMonth();
  const { first: from, last: to } = monthBounds(month);
  const emp = sp.emp ?? "";
  const friday = isValidDate(sp.friday) && isFriday(sp.friday) ? sp.friday : lastFriday(today);

  const supabase = await createClient();
  const [emps, range, fri] = await Promise.all([
    supabase.from("employees").select("code,name,role").eq("active", true).order("code"),
    supabase.from("attendance_daily").select("*").gte("work_date", from).lte("work_date", to).range(0, 9999),
    supabase.from("attendance_daily").select("*").eq("work_date", friday),
  ]);
  const error = emps.error?.message ?? range.error?.message ?? fri.error?.message;
  const fullRoster = emps.data ?? [];
  const roster = emp ? fullRoster.filter((e) => e.code === emp) : fullRoster;
  const rows = (range.data ?? []) as DailyRow[];

  const summary = roster.map((e) => {
    const mine = rows.filter((r) => r.employee_code === e.code);
    const n = (s: string) => mine.filter((r) => r.attendance_status === s).length;
    const regular = mine.reduce((a, r) => a + r.regular_minutes, 0);
    const otNormal = mine.filter((r) => r.overtime_rate_multiplier === 1.5).reduce((a, r) => a + r.overtime_minutes, 0);
    const otFriday = mine.filter((r) => r.overtime_rate_multiplier === 2).reduce((a, r) => a + r.overtime_minutes, 0);
    const paid = mine.reduce((a, r) => a + paidMinutes(r.overtime_minutes, r.overtime_rate_multiplier), 0);
    return { code: e.code, name: e.name, present: n("present"), incomplete: n("incomplete"), absent: n("absent"), sick: n("sick_leave"), holiday: n("holiday"), regular, otNormal, otFriday, paid };
  });
  const csvRows = summary.map((s) => [s.code, s.name, s.present, s.incomplete, s.absent, s.sick, s.holiday, (s.regular / 60).toFixed(2), (s.otNormal / 60).toFixed(2), (s.otFriday / 60).toFixed(2), (s.paid / 60).toFixed(2)]);

  const friRows = new Map(((fri.data ?? []) as DailyRow[]).map((r) => [r.employee_code, r]));
  const attended = roster.filter((e) => friRows.has(e.code));

  return (
    <>
      <ReportTabs active="summary" />
      <PageTitle title="Reports" description="Working hours, overtime and absences from verified attendance records." />
      {error && <QueryError message={error} />}

      <Card title={`Summary, ${monthLabel(month)}`} action={<CsvButton filename={`attendance_${month}${emp ? `_${emp}` : ""}.csv`} header={["Code", "Name", "Present", "Incomplete", "Absent", "Sick leave", "Holiday", "Regular hours", "Overtime hours (1.5x)", "Friday overtime hours (2x)", "Paid overtime hours"]} rows={csvRows} />}>
        <form className="flex flex-wrap items-end gap-2 border-b border-slate-100 p-4">
          <Link className={btnGhost} href={`/reports?m=${shiftMonth(month, -1)}${emp ? `&emp=${emp}` : ""}`} aria-label="Previous month">‹</Link>
          <label className="text-xs font-medium text-slate-600">Month<input type="month" name="m" defaultValue={month} max={currentMonth()} className={inputCls} /></label>
          <label className="text-xs font-medium text-slate-600">Employee
            <select name="emp" defaultValue={emp} className={inputCls}><option value="">All employees</option>{fullRoster.map((e) => <option key={e.code} value={e.code}>{e.name} ({e.code})</option>)}</select></label>
          <button className={btnGhost}>Apply</button>
          <Link className={btnGhost} href={`/reports?m=${shiftMonth(month, 1)}${emp ? `&emp=${emp}` : ""}`} aria-label="Next month">›</Link>
        </form>
        {roster.length === 0 ? <Empty>No employees to report on.</Empty> : (
          <div className="overflow-x-auto"><table className="w-full">
            <thead className="border-b border-slate-100"><tr><th className={thCls}>Employee</th><th className={thCls}>Present</th><th className={thCls}>Incomplete</th><th className={thCls}>Absent</th><th className={thCls}>Sick</th><th className={thCls}>Holiday</th><th className={thCls}>Regular</th><th className={thCls}>Overtime 1.5×</th><th className={thCls}>Friday 2×</th><th className={thCls}>Paid OT</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {summary.map((s) => (
                <tr key={s.code}><td className={tdCls}><Link href={`/employees/${s.code}`} dir="auto" className="font-medium text-slate-800 hover:underline">{s.name}</Link><span className="num ml-2 text-xs text-slate-400">{s.code}</span></td>
                  <td className={`${tdCls} num`}>{s.present}</td><td className={`${tdCls} num`}>{s.incomplete}</td><td className={`${tdCls} num`}>{s.absent}</td><td className={`${tdCls} num`}>{s.sick}</td><td className={`${tdCls} num`}>{s.holiday}</td>
                  <td className={`${tdCls} num`}>{fmtMinutes(s.regular)}</td><td className={`${tdCls} num`}>{fmtMinutes(s.otNormal)}</td><td className={`${tdCls} num`}>{fmtMinutes(s.otFriday)}</td><td className={`${tdCls} num font-semibold`}>{fmtMinutes(s.paid)}</td></tr>
              ))}
            </tbody></table></div>
        )}
      </Card>
      <p className="mt-2 text-xs text-slate-500">Paid overtime = overtime hours × 1.5 on normal days and × 2 on Fridays. Counts include only days that have an attendance record.</p>

      <Card title="Friday attendance" className="mt-6" action={<CsvButton filename={`friday_${friday}.csv`} header={["Code", "Name", "Attended", "First in", "Last out", "Hours"]} rows={roster.map((e) => { const r = friRows.get(e.code); return [e.code, e.name, r ? "Yes" : "No", fmtTime(r?.first_in), fmtTime(r?.last_out), r ? (r.worked_minutes / 60).toFixed(2) : ""]; })} />}>
        <form className="flex flex-wrap items-end gap-2 border-b border-slate-100 p-4">
          <label className="text-xs font-medium text-slate-600">Friday<input type="date" name="friday" defaultValue={friday} max={today} className={inputCls} /></label>
          <input type="hidden" name="m" value={month} /><input type="hidden" name="emp" value={emp} />
          <button className={btnGhost}>Show</button>
          <span className="pb-2 text-sm text-slate-500">{attended.length} attended · {roster.length - attended.length} did not attend</span>
        </form>
        <div className="overflow-x-auto"><table className="w-full">
          <thead className="border-b border-slate-100"><tr><th className={thCls}>Employee</th><th className={thCls}>Attended</th><th className={thCls}>In</th><th className={thCls}>Out</th><th className={thCls}>Hours (2×)</th></tr></thead>
          <tbody className="divide-y divide-slate-100">
            {roster.map((e) => { const r = friRows.get(e.code); return (
              <tr key={e.code}><td className={tdCls} dir="auto">{e.name}</td><td className={tdCls}><StatusBadge status={r ? r.attendance_status : "not_attended"} /></td>
                <td className={`${tdCls} num`}>{fmtTime(r?.first_in)}</td><td className={`${tdCls} num`}>{fmtTime(r?.last_out)}</td><td className={`${tdCls} num`}>{r ? fmtMinutes(r.overtime_minutes) : "—"}</td></tr>
            ); })}
          </tbody></table></div>
      </Card>
    </>
  );
}
