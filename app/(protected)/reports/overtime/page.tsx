import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageTitle } from "@/components/page-title";
import { ReportTabs } from "@/components/report-tabs";
import { btnGhost, Card, Denied, Empty, inputCls, QueryError, Stat, tdCls, thCls } from "@/components/ui";
<<<<<<< HEAD
import { currentMonth, dayNumber, fmtDate, fmtMinutes, fmtTime, hours, isValidMonth, monthBounds, monthLabel, paidMinutes, shiftMonth } from "@/lib/time";
import type { DailyRow } from "@/lib/types";
import { CsvButton } from "../csv-button";
import { HBars, StackedBars, STATUS_COLORS } from "@/components/charts";
=======
import { currentMonth, fmtDate, fmtMinutes, fmtTime, hours, isValidMonth, monthBounds, monthLabel, paidMinutes, shiftMonth } from "@/lib/time";
import type { DailyRow } from "@/lib/types";
import { CsvButton } from "../csv-button";
>>>>>>> d328ae022601ce40b31a090d1ad3ceff9f517666

export default async function OvertimePage({ searchParams }: { searchParams: Promise<{ m?: string; emp?: string }> }) {
  const { role } = await requireUser();
  if (role === "gatekeeper") return <Denied what="reports" />;
  const sp = await searchParams;
  const month = isValidMonth(sp.m) ? sp.m : currentMonth();
  const emp = sp.emp ?? "";
  const { first, last } = monthBounds(month);

  const supabase = await createClient();
  let q = supabase.from("attendance_daily").select("*").gte("work_date", first).lte("work_date", last).gt("overtime_minutes", 0).order("work_date", { ascending: false }).range(0, 9999);
  if (emp) q = q.eq("employee_code", emp);
  const [emps, ot] = await Promise.all([supabase.from("employees").select("code,name").order("code"), q]);
  const names = new Map((emps.data ?? []).map((e) => [e.code, e.name]));
  const records = (ot.data ?? []) as DailyRow[];

  const byEmp = new Map<string, { code: string; days: number; overtime: number; paid: number }>();
  for (const r of records) {
    const cur = byEmp.get(r.employee_code) ?? { code: r.employee_code, days: 0, overtime: 0, paid: 0 };
    cur.days++; cur.overtime += r.overtime_minutes; cur.paid += paidMinutes(r.overtime_minutes, r.overtime_rate_multiplier);
    byEmp.set(r.employee_code, cur);
  }
  const totals = [...byEmp.values()].sort((a, b) => b.overtime - a.overtime);
  const totalOt = totals.reduce((a, t) => a + t.overtime, 0);
  const totalPaid = totals.reduce((a, t) => a + t.paid, 0);
  const error = emps.error?.message ?? ot.error?.message;
<<<<<<< HEAD
  const h1 = (m: number) => Math.round((m / 60) * 10) / 10;
  const topRows = totals.slice(0, 12).map((t) => ({ label: names.get(t.code) ?? t.code, values: { paid: h1(t.paid) } }));
  const byDay = new Map<string, { overtime: number; paid: number }>();
  for (const r of records) {
    const cur = byDay.get(r.work_date) ?? { overtime: 0, paid: 0 };
    cur.overtime += r.overtime_minutes; cur.paid += paidMinutes(r.overtime_minutes, r.overtime_rate_multiplier);
    byDay.set(r.work_date, cur);
  }
  const dayBars = [...byDay.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([d, v]) => ({ label: dayNumber(d), title: d, values: { overtime: h1(v.overtime) } }));
=======
>>>>>>> d328ae022601ce40b31a090d1ad3ceff9f517666

  return (
    <>
      <ReportTabs active="overtime" />
      <PageTitle title="Overtime report" description={`${monthLabel(month)}. Overtime above 8 h is paid at 1.5×; Friday hours at 2×.`} />
      {error && <QueryError message={error} />}

      <form className="mb-5 flex flex-wrap items-end gap-2">
        <Link className={btnGhost} href={`/reports/overtime?m=${shiftMonth(month, -1)}${emp ? `&emp=${emp}` : ""}`} aria-label="Previous month">‹</Link>
        <label className="text-xs font-medium text-slate-600">Month<input type="month" name="m" defaultValue={month} max={currentMonth()} className={inputCls} /></label>
        <label className="text-xs font-medium text-slate-600">Employee
          <select name="emp" defaultValue={emp} className={inputCls}><option value="">All employees</option>{(emps.data ?? []).map((e) => <option key={e.code} value={e.code}>{e.name} ({e.code})</option>)}</select></label>
        <button className={btnGhost}>Apply</button>
        <Link className={btnGhost} href={`/reports/overtime?m=${shiftMonth(month, 1)}${emp ? `&emp=${emp}` : ""}`} aria-label="Next month">›</Link>
      </form>

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Employees with overtime" value={totals.length} />
        <Stat label="Overtime hours" value={fmtMinutes(totalOt)} />
        <Stat label="Paid overtime hours" value={fmtMinutes(totalPaid)} hint="Overtime × rate" />
      </div>

<<<<<<< HEAD
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card title="Paid overtime hours per employee (top 12)">
          <div className="p-5">
            {topRows.length === 0 ? <Empty>No overtime recorded.</Empty> : (
              <HBars ariaLabel="Paid overtime hours per employee" unit=" h" rows={topRows} series={[{ key: "paid", label: "Paid overtime hours", color: STATUS_COLORS.overtime }]} />
            )}
          </div>
        </Card>
        <Card title="Overtime hours per day">
          <div className="p-5">
            {dayBars.length === 0 ? <Empty>No overtime recorded.</Empty> : (
              <StackedBars ariaLabel="Total overtime hours per day" data={dayBars} unit=" h" series={[{ key: "overtime", label: "Overtime hours", color: STATUS_COLORS.overtime }]} />
            )}
          </div>
        </Card>
      </div>

=======
>>>>>>> d328ae022601ce40b31a090d1ad3ceff9f517666
      <Card title="Total per employee" className="mt-6" action={<CsvButton filename={`overtime_totals_${month}.csv`} header={["Code", "Name", "Days with overtime", "Overtime hours", "Paid overtime hours"]} rows={totals.map((t) => [t.code, names.get(t.code) ?? "", t.days, hours(t.overtime), hours(t.paid)])} />}>
        {totals.length === 0 ? <Empty>No overtime recorded for this selection.</Empty> : (
          <div className="overflow-x-auto"><table className="w-full">
            <thead className="border-b border-slate-100"><tr><th className={thCls}>Employee</th><th className={thCls}>Days</th><th className={thCls}>Overtime hours</th><th className={thCls}>Paid overtime hours</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {totals.map((t) => (
                <tr key={t.code}><td className={tdCls}><Link href={`/employees/${t.code}?m=${month}`} dir="auto" className="font-medium text-slate-800 hover:underline">{names.get(t.code) ?? t.code}</Link><span className="num ml-2 text-xs text-slate-400">{t.code}</span></td>
                  <td className={`${tdCls} num`}>{t.days}</td><td className={`${tdCls} num font-semibold`}>{fmtMinutes(t.overtime)}</td><td className={`${tdCls} num font-semibold`}>{fmtMinutes(t.paid)}</td></tr>
              ))}
            </tbody></table></div>
        )}
      </Card>

      <Card title="Individual overtime records" className="mt-6" action={<CsvButton filename={`overtime_records_${month}.csv`} header={["Date", "Code", "Name", "In", "Out", "Regular hours", "Overtime hours", "Rate", "Paid overtime hours"]} rows={records.map((r) => [r.work_date, r.employee_code, names.get(r.employee_code) ?? "", fmtTime(r.first_in), fmtTime(r.last_out), hours(r.regular_minutes), hours(r.overtime_minutes), r.overtime_rate_multiplier, hours(paidMinutes(r.overtime_minutes, r.overtime_rate_multiplier))])} />}>
        {records.length === 0 ? <Empty>No overtime records.</Empty> : (
          <div className="overflow-x-auto"><table className="w-full">
            <thead className="border-b border-slate-100"><tr><th className={thCls}>Date</th><th className={thCls}>Employee</th><th className={thCls}>In</th><th className={thCls}>Out</th><th className={thCls}>Regular</th><th className={thCls}>Overtime</th><th className={thCls}>Rate</th><th className={thCls}>Paid</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {records.map((r) => (
                <tr key={r.id}><td className={`${tdCls} num`}>{fmtDate(r.work_date)}</td><td className={tdCls} dir="auto">{names.get(r.employee_code) ?? r.employee_code}</td>
                  <td className={`${tdCls} num`}>{fmtTime(r.first_in)}</td><td className={`${tdCls} num`}>{fmtTime(r.last_out)}</td><td className={`${tdCls} num`}>{fmtMinutes(r.regular_minutes)}</td>
                  <td className={`${tdCls} num`}>{fmtMinutes(r.overtime_minutes)}</td><td className={`${tdCls} num`}>×{r.overtime_rate_multiplier}</td><td className={`${tdCls} num font-semibold`}>{fmtMinutes(paidMinutes(r.overtime_minutes, r.overtime_rate_multiplier))}</td></tr>
              ))}
            </tbody></table></div>
        )}
      </Card>
    </>
  );
}
