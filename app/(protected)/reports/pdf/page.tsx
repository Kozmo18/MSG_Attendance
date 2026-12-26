import { requireUser } from "@/lib/auth";
import { payrollStartDay } from "@/lib/payroll";
import { createClient } from "@/lib/supabase/server";
import { PageTitle } from "@/components/page-title";
import { btnGhost, Denied, inputCls, QueryError } from "@/components/ui";
import { addDays, fmtDate, fmtDateTime, fmtMinutes, fmtTime, isValidDate, monthBounds, periodOf, todayKhartoum } from "@/lib/time";
import { PrintButton } from "./print-button";

const TYPES = { attendance: "Daily attendance (cutoff snapshot)", hours: "Daily working hours", week: "Weekly report", month: "Monthly report", year: "Annual report", custom: "Custom period report" } as const;
type Type = keyof typeof TYPES;
type Summary = { employee_code: string; employee_name: string; position_name: string; days_present: number; days_late: number; late_minutes: number; days_absent: number; worked_minutes: number; regular_minutes: number; overtime_minutes: number; incomplete_days: number };

function Table({ title, head, rows }: { title: string; head: string[]; rows: React.ReactNode[][] }) {
  return (
    <section className="mb-6">
      <h3 className="mb-2 text-sm font-bold">{title}</h3>
      {rows.length === 0 ? <p className="text-sm text-slate-500">No records.</p> : (
        <table className="w-full border-collapse text-xs">
          <thead><tr>{head.map((h) => <th key={h} className="border border-slate-300 bg-slate-100 px-2 py-1 text-start">{h}</th>)}</tr></thead>
          <tbody>{rows.map((r, i) => <tr key={i} className="break-inside-avoid">{r.map((c, j) => <td key={j} dir="auto" className="border border-slate-300 px-2 py-1">{c}</td>)}</tr>)}</tbody>
        </table>
      )}
    </section>
  );
}

export default async function PdfReports({ searchParams }: { searchParams: Promise<{ type?: string; date?: string; to?: string }> }) {
  const { role } = await requireUser();
  if (!["system_admin", "hr_admin"].includes(role)) return <Denied what="reports" />;
  const sp = await searchParams;
  const type: Type = sp.type && sp.type in TYPES ? (sp.type as Type) : "attendance";
  const date = isValidDate(sp.date) ? sp.date : todayKhartoum();

  const startDay = await payrollStartDay();
  let from = date, to = date;
  if (type === "week") {
    // Factory week: Saturday to Friday
    from = addDays(date, -((new Date(`${date}T00:00:00Z`).getUTCDay() + 1) % 7));
    to = addDays(from, 6);
  } else if (type === "month") ({ first: from, last: to } = monthBounds(periodOf(date, startDay), startDay));
  else if (type === "year") { from = `${date.slice(0, 4)}-01-01`; to = `${date.slice(0, 4)}-12-31`; }
  else if (type === "custom") to = isValidDate(sp.to) && sp.to >= date ? sp.to : date;

  const supabase = await createClient();
  let error: string | undefined;
  let body: React.ReactNode = null;

  if (type === "attendance") {
    const res = await supabase.from("attendance_snapshots").select("*").eq("work_date", date).order("shift").order("employee_code");
    error = res.error?.message;
    const rows = res.data ?? [];
    const count = (c: string) => rows.filter((r) => r.classification === c).length;
    body = (
      <>
        <Table title="Summary" head={["Employees", "Present", "Late", "Absent", "Expected absence", "Annual leave", "Sick leave", "Holiday"]}
          rows={rows.length ? [[rows.length, ...["present", "late", "absent", "expected_absence", "annual_leave", "sick_leave", "official_holiday"].map(count)]] : []} />
        <Table title="Employees" head={["Code", "Name", "Position", "Department", "Shift", "Check-in", "Status", "Late (min)", "Reason"]}
          rows={rows.map((r) => [r.employee_code, r.employee_name, r.position_name, r.department_name, r.shift, fmtTime(r.check_in), r.classification.replace("_", " "), r.late_minutes || "", r.reason])} />
      </>
    );
  } else if (type === "hours") {
    const [daily, emps] = await Promise.all([
      supabase.from("attendance_daily").select("*").eq("work_date", date),
      supabase.from("employees").select("code,name,role").order("code"),
    ]);
    error = daily.error?.message ?? emps.error?.message;
    const byCode = new Map((daily.data ?? []).map((r) => [r.employee_code, r]));
    body = <Table title="Working hours" head={["Code", "Name", "Position", "In", "Out", "Worked", "Regular", "Overtime", "Status"]}
      rows={(emps.data ?? []).filter((e) => byCode.has(e.code)).map((e) => {
        const r = byCode.get(e.code)!;
        const open = r.first_in && !r.last_out;
        return [e.code, e.name, e.role, fmtTime(r.first_in), fmtTime(r.last_out), open ? "Incomplete" : fmtMinutes(r.worked_minutes), open ? "" : fmtMinutes(r.regular_minutes), open ? "" : fmtMinutes(r.overtime_minutes), r.attendance_status.replace("_", " ")];
      })} />;
  } else {
    const [sum, leave] = await Promise.all([
      supabase.rpc("attendance_summary", { p_from: from, p_to: to }),
      supabase.from("leave_transactions").select("employee_code,leave_type,days").in("kind", ["taken", "reversal"]).gte("period", from).lte("period", to),
    ]);
    error = sum.error?.message ?? leave.error?.message;
    const rows = ((sum.data ?? []) as Summary[]).sort((a, b) => a.employee_code.localeCompare(b.employee_code));
    const total = (k: keyof Summary) => rows.reduce((a, r) => a + Number(r[k]), 0);
    const leaveOf = (code: string | null, t: string) => -(leave.data ?? []).filter((l) => l.leave_type === t && (!code || l.employee_code === code)).reduce((a, l) => a + Number(l.days), 0);
    const rate = (r: Summary) => { const d = Number(r.days_present) + Number(r.days_absent); return d ? Math.round((100 * Number(r.days_present)) / d) : 0; };
    const top = (title: string, by: (r: Summary) => number, show: (r: Summary) => React.ReactNode) =>
      <Table title={title} head={["Name", "Value"]} rows={[...rows].sort((a, b) => by(b) - by(a)).slice(0, 5).map((r) => [r.employee_name, show(r)])} />;
    body = (
      <>
        <Table title="Summary" head={["Worked", "Regular", "Overtime", "Average per employee", "Attendance", "Late arrivals", "Absences", "Annual leave days", "Sick days"]}
          rows={rows.length ? [[fmtMinutes(total("worked_minutes")), fmtMinutes(total("regular_minutes")), fmtMinutes(total("overtime_minutes")), fmtMinutes(Math.round(total("worked_minutes") / rows.length)),
            `${Math.round((100 * total("days_present")) / Math.max(1, total("days_present") + total("days_absent")))}%`, total("days_late"), total("days_absent"), leaveOf(null, "annual"), leaveOf(null, "sick")]] : []} />
        <Table title="Employees" head={["Code", "Name", "Present", "Attendance", "Late", "Absent", "Annual", "Sick", "Worked", "Regular", "Overtime", "Incomplete"]}
          rows={rows.map((r) => [r.employee_code, r.employee_name, r.days_present, `${rate(r)}%`, r.days_late, r.days_absent, leaveOf(r.employee_code, "annual"), leaveOf(r.employee_code, "sick"), fmtMinutes(Number(r.worked_minutes)), fmtMinutes(Number(r.regular_minutes)), fmtMinutes(Number(r.overtime_minutes)), r.incomplete_days])} />
        <div className="grid grid-cols-3 gap-4">
          {top("Most hours", (r) => Number(r.worked_minutes), (r) => fmtMinutes(Number(r.worked_minutes)))}
          {top("Most overtime", (r) => Number(r.overtime_minutes), (r) => fmtMinutes(Number(r.overtime_minutes)))}
          {top("Best punctuality", (r) => Number(r.days_present) - 2 * Number(r.days_late), (r) => `${r.days_late} late in ${r.days_present} days`)}
        </div>
      </>
    );
  }

  return (
    <>
      <div className="print:hidden">
        <PageTitle title="PDF reports" description="Choose a report, then Save as PDF.">
          <form className="flex flex-wrap items-center gap-2">
            <select name="type" defaultValue={type} className={`${inputCls} w-auto`} aria-label="Report">{Object.entries(TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            <input type="date" name="date" defaultValue={date} className={`${inputCls} w-auto`} aria-label="Date or start date" />
            <input type="date" name="to" defaultValue={to} className={`${inputCls} w-auto`} aria-label="End date (custom only)" />
            <button className={btnGhost}>Show</button>
            <PrintButton />
          </form>
        </PageTitle>
      </div>
      {error && <QueryError message={error} />}
      <article className="overflow-x-auto rounded-xl border border-slate-200 bg-white p-6 print:border-0 print:p-0">
        <header className="mb-4 border-b border-slate-300 pb-3">
          <p className="text-sm font-bold">MSG Food Factory, Mahgoub Sons Group</p>
          <h2 className="text-lg font-bold">{TYPES[type]}</h2>
          <p className="text-xs text-slate-500">{fmtDate(from)}{to !== from ? ` to ${fmtDate(to)}` : ""}. Generated {fmtDateTime(new Date().toISOString())}.</p>
        </header>
        {body}
      </article>
    </>
  );
}
