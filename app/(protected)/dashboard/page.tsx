import { getT } from "@/lib/i18n-server";
import { requireUser } from "@/lib/auth";
import { payrollStartDay } from "@/lib/payroll";
import { createClient } from "@/lib/supabase/server";
import { PageTitle } from "@/components/page-title";
import { Card, Empty, QueryError, Stat, StatusBadge } from "@/components/ui";
import { addDays, dayNumber, fmtDateTime, fmtMinutes, fmtTime, isFriday, isStale, paidMinutes, shortDay, todayKhartoum, monthBounds, periodOf } from "@/lib/time";
import { Donut, HBars, StackedBars, STATUS_COLORS } from "@/components/charts";
import type { AttendanceStatus } from "@/lib/types";
import Link from "next/link";

export default async function DashboardPage() {
  const { role } = await requireUser();
  const supabase = await createClient();
  const today = todayKhartoum();

  // The gate only needs to know who is inside and since when.
  if (role === "gatekeeper") {
    const { data, error } = await supabase.from("inside_now").select("code,kind,name,since").order("since", { ascending: false });
    const list = data ?? [];
    const t = await getT();
    const groups = [
      { title: t("Inside now"), rows: list.filter((r) => !isStale(r.since)), empty: t("Nobody is inside.") },
      { title: t("No sign-out recorded"), rows: list.filter((r) => isStale(r.since)), empty: "" },
    ];
    return (
      <>
        <PageTitle title={t("Inside now")} description={`${groups[0].rows.length} ${t("on site")}`} />
        {error && <QueryError message={error.message} />}
        <div className="space-y-6">
          {groups.filter((g) => g.rows.length > 0 || g.empty).map((g) => (
            <Card key={g.title} title={`${g.title} (${g.rows.length})`}>
              {g.rows.length === 0 ? <Empty>{g.empty}</Empty> : (
                <ul className="divide-y divide-slate-100">
                  {g.rows.map((r) => (
                    <li key={`${r.kind}-${r.code}`} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                      <span><span dir="auto" className="font-medium text-slate-800">{r.name}</span><span className="ml-2 text-xs text-slate-400">{t(r.kind)}</span></span>
                      <span className="num whitespace-nowrap text-slate-600">{t("since")} {fmtDateTime(r.since)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          ))}
        </div>
      </>
    );
  }

  const canSeeGate = role !== "supervisor";

  const weekStart = addDays(today, -6);
  const startDay = await payrollStartDay();
  const monthStart = monthBounds(periodOf(today, startDay), startDay).first;
  const [emp, daily, inside, pending, pendingCorr, week, month] = await Promise.all([
    supabase.from("employees").select("code", { count: "exact", head: true }).eq("active", true),
    supabase.from("attendance_daily").select("employee_code,attendance_status,first_in,last_out,overtime_minutes,overtime_rate_multiplier,employees(name)").eq("work_date", today),
    canSeeGate ? supabase.from("inside_now").select("code,kind,name,role_or_institution,since").order("since", { ascending: false }) : Promise.resolve({ data: null, error: null }),
    ["system_admin", "hr_admin"].includes(role)
      ? supabase.from("holiday_requests").select("id", { count: "exact", head: true }).eq("review_status", "pending")
      : Promise.resolve({ count: null, error: null }),
    ["system_admin", "hr_admin"].includes(role)
      ? supabase.from("attendance_correction_requests").select("id", { count: "exact", head: true }).eq("review_status", "pending")
      : Promise.resolve({ count: null, error: null }),
    supabase.from("attendance_daily").select("work_date,attendance_status").gte("work_date", weekStart).lte("work_date", today).range(0, 4999),
    supabase.from("attendance_daily").select("employee_code,overtime_minutes,overtime_rate_multiplier,employees(name)").gte("work_date", monthStart).gt("overtime_minutes", 0).range(0, 4999),
  ]);

  const [missed, away] = await Promise.all([
    supabase.from("attendance_daily").select("employee_code,work_date,first_in,employees(name)").gte("work_date", weekStart).lt("work_date", today).not("first_in", "is", null).is("last_out", null).order("work_date", { ascending: false }),
    supabase.from("employee_leaves").select("id,leave_type,end_date,employees(name)").lte("start_date", today).gte("end_date", today),
  ]);
  const isHr = ["system_admin", "hr_admin"].includes(role);
  const actions = [
    { label: "Today's attendance", href: "/attendance" },
    { label: "My team", href: "/supervisor" },
    { label: "Request leave", href: "/leave" },
    ...(isHr ? [{ label: "HR dashboard", href: "/hr" }, { label: "PDF reports", href: "/reports/pdf" }, { label: "Holidays", href: "/leave/manage" }] : []),
  ];
  const lists = [
    { title: "Missed sign-out, last 7 days", empty: "No missed sign-outs.", rows: ((missed.data ?? []) as unknown as { employee_code: string; work_date: string; first_in: string; employees: { name: string } | null }[]).map((r) => ({ key: `${r.employee_code}${r.work_date}`, name: r.employees?.name ?? r.employee_code, note: `In ${fmtDateTime(r.first_in)}` })) },
    { title: "On leave today", empty: "Nobody is on leave.", rows: ((away.data ?? []) as unknown as { id: number; leave_type: string; end_date: string; employees: { name: string } | null }[]).map((r) => ({ key: String(r.id), name: r.employees?.name ?? "Employee", note: `${r.leave_type === "sick_leave" ? "Sick" : "Annual"}, until ${r.end_date}` })) },
  ];

  // Chart data
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const weekRows = (week.data ?? []) as { work_date: string; attendance_status: string }[];
  const weekBars = weekDays.map((d) => {
    const mine = weekRows.filter((r) => r.work_date === d);
    const n = (...st: string[]) => mine.filter((r) => st.includes(r.attendance_status)).length;
    return { label: shortDay(d), title: d, values: { present: n("present"), incomplete: n("incomplete"), absent: n("absent"), leave: n("sick_leave", "holiday") } };
  });
  const otByEmp = new Map<string, { name: string; minutes: number; paid: number }>();
  for (const r of (month.data ?? []) as unknown as { employee_code: string; overtime_minutes: number; overtime_rate_multiplier: number; employees: { name: string } | null }[]) {
    const cur = otByEmp.get(r.employee_code) ?? { name: r.employees?.name ?? r.employee_code, minutes: 0, paid: 0 };
    cur.minutes += r.overtime_minutes; cur.paid += paidMinutes(r.overtime_minutes, r.overtime_rate_multiplier);
    otByEmp.set(r.employee_code, cur);
  }
  const topOt = [...otByEmp.values()].sort((a, b) => b.paid - a.paid).slice(0, 6)
    .map((o) => ({ label: o.name, values: { paid: Math.round((o.paid / 60) * 10) / 10 } }));

  const rows = (daily.data ?? []) as unknown as { employee_code: string; attendance_status: AttendanceStatus; first_in: string | null; last_out: string | null; overtime_minutes: number; employees: { name: string } | null }[];
  const count = (s: AttendanceStatus) => rows.filter((r) => r.attendance_status === s).length;
  const overtime = rows.reduce((a, r) => a + r.overtime_minutes, 0);
  const allInside = inside.data ?? [];
  const insideRows = allInside.filter((r) => !isStale(r.since));
  const forgotRows = allInside.filter((r) => isStale(r.since));
  const err = emp.error?.message ?? daily.error?.message ?? inside.error?.message;

  return (
    <>
      <PageTitle title="Home" description={isFriday(today) ? "Friday: all attendance counts as overtime; no absences are generated." : "Today at the factory."} />
      {err && <QueryError message={err} />}
      <div className="mb-4 flex flex-wrap gap-2">
        {actions.map((a) => <Link key={a.href} href={a.href} className="rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:border-blue-600 hover:text-blue-700">{a.label}</Link>)}
      </div>
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        {canSeeGate && <Stat label="Inside now" value={insideRows.length} hint="Employees, visitors and contractors on site" />}
        <Stat label="Present today" value={count("present")} hint={`of ${emp.count ?? "—"} active employees`} />
        <Stat label="Need review" value={count("incomplete")} hint="Incomplete scan sequences" />
        <Stat label="Overtime today" value={fmtMinutes(overtime)} hint={isFriday(today) ? "Paid at 2×" : "Above 8 h, paid at 1.5×"} />
      </div>

      {typeof pending.count === "number" && pending.count > 0 && (
        <Link href="/leave" className="mt-4 block rounded-xl border border-amber-200 bg-amber-50 px-5 py-3 text-sm font-medium text-amber-900">
          {pending.count} leave request{pending.count === 1 ? "" : "s"} waiting for review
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

      <div className="mt-4 grid gap-6 lg:grid-cols-2">
        {lists.map((l) => (
          <Card key={l.title} title={`${l.title} (${l.rows.length})`}>
            {l.rows.length === 0 ? <Empty>{l.empty}</Empty> : (
              <ul className="max-h-56 divide-y divide-slate-100 overflow-y-auto">
                {l.rows.map((r) => <li key={r.key} className="flex justify-between gap-3 px-5 py-2.5 text-sm"><span dir="auto" className="font-medium text-slate-800">{r.name}</span><span className="num text-slate-500">{r.note}</span></li>)}
              </ul>
            )}
          </Card>
        ))}
      </div>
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
      <details className="mt-6">
        <summary className="cursor-pointer rounded-2xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-800 shadow-sm">Charts and trends</summary>
      <div className="mt-6 grid gap-6 lg:grid-cols-[2fr_1fr]">
        <Card title="Attendance, last 7 days">
          <div className="p-5">
            {weekRows.length === 0 ? <Empty>No attendance records in the last 7 days.</Empty> : (
              <StackedBars ariaLabel="Employees per day by attendance status, last 7 days" unit="" maxLabels={7}
                data={weekBars}
                series={[
                  { key: "present", label: "Present", color: STATUS_COLORS.present },
                  { key: "incomplete", label: "Incomplete", color: STATUS_COLORS.incomplete },
                  { key: "absent", label: "Absent", color: STATUS_COLORS.absent },
                  { key: "leave", label: "On leave", color: STATUS_COLORS.holiday },
                ]} />
            )}
          </div>
        </Card>
        <Card title="Today">
          <Donut ariaLabel="Today's attendance by status" centerLabel="employees" slices={[
            { label: "Present", value: count("present"), color: STATUS_COLORS.present },
            { label: "Incomplete", value: count("incomplete"), color: STATUS_COLORS.incomplete },
            { label: "Absent", value: count("absent"), color: STATUS_COLORS.absent },
            { label: "On leave", value: count("sick_leave") + count("holiday"), color: STATUS_COLORS.holiday },
            { label: "No record yet", value: Math.max(0, (emp.count ?? 0) - rows.length), color: STATUS_COLORS.none },
          ]} />
        </Card>
      </div>

      <Card title="Paid overtime this pay period, top employees (hours)" className="mt-6">
        <div className="p-5">
          {topOt.length === 0 ? <Empty>No overtime recorded this pay period.</Empty> : (
            <HBars ariaLabel="Paid overtime hours per employee this pay period" unit=" h" rows={topOt} series={[{ key: "paid", label: "Paid overtime hours", color: STATUS_COLORS.overtime }]} />
          )}
        </div>
      </Card>

      </details>
    </>
  );
}
