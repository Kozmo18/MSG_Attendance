import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { payrollStartDay } from "@/lib/payroll";
import { createClient } from "@/lib/supabase/server";
import { PageTitle } from "@/components/page-title";
import { btnGhost, Card, Denied, Empty, QueryError, Stat, StatusBadge, tdCls, thCls } from "@/components/ui";
import { currentMonth, dayNumber, fmtDate, fmtDateTime, fmtMinutes, fmtTime, isValidMonth, leaveDays, monthBounds, monthLabel, paidMinutes, shiftMonth, todayKhartoum } from "@/lib/time";
import type { DailyRow } from "@/lib/types";
import { MonthCalendar } from "@/components/month-calendar";
import { AdjustForm, RecordForm } from "../../leave/manage/forms";
import { StackedBars, STATUS_COLORS } from "@/components/charts";

export default async function EmployeeProfile({ params, searchParams }: { params: Promise<{ code: string }>; searchParams: Promise<{ m?: string }> }) {
  const { role } = await requireUser();
  if (role === "gatekeeper") return <Denied what="employee profiles" />;
  const code = decodeURIComponent((await params).code).toUpperCase();
  const sp = await searchParams;
  const startDay = await payrollStartDay();
  const month = isValidMonth(sp.m) ? sp.m : currentMonth(startDay);
  const { first, last } = monthBounds(month, startDay);
  const year = todayKhartoum().slice(0, 4);
  const isHr = ["system_admin", "hr_admin"].includes(role);

  const supabase = await createClient();
  // RLS decides what this role can see: HR sees everyone, supervisors only their team members.
  const { data: emp, error } = await supabase.from("employees")
    .select("code,name,role,active,created_at,joining_date,employment_status,team_members(assigned_from,assigned_until,teams(name,departments(name)))").eq("code", code).maybeSingle();

  if (error) return <QueryError message={error.message} />;
  if (!emp) {
    return (
      <>
        <PageTitle title="Employee not found" />
        <p className="rounded-lg bg-amber-50 p-4 text-sm text-amber-900">No employee with code <span className="num font-semibold">{code}</span> {isHr ? "exists." : "is available to you."} Scan another card or <Link className="underline" href="/employees">browse the directory</Link>.</p>
      </>
    );
  }

  const [balance, ledger] = await Promise.all([
    supabase.from("leave_balances").select("annual_balance,annual_used_this_year,sick_taken_this_year").eq("employee_code", code).maybeSingle(),
    supabase.from("leave_transactions").select("id,leave_type,kind,days,period,reason").eq("employee_code", code).order("created_at", { ascending: false }).limit(30),
  ]);

  const [snaps, holidays] = await Promise.all([
    supabase.from("attendance_snapshots").select("work_date").eq("employee_code", code).eq("classification", "late").gte("work_date", first).lte("work_date", last),
    supabase.from("official_holidays").select("holiday_date").gte("holiday_date", first).lte("holiday_date", last),
  ]);

  const [daily, scans, leaves, requests, adj] = await Promise.all([
    supabase.from("attendance_daily").select("*").eq("employee_code", code).gte("work_date", first).lte("work_date", last).order("work_date", { ascending: false }),
    role === "supervisor" ? Promise.resolve({ data: null, error: null }) : supabase.from("scans").select("id,scanned_at,type,device").eq("code", code).order("scanned_at", { ascending: false }).limit(40),
    supabase.from("employee_leaves").select("id,leave_type,start_date,end_date,reason").eq("employee_code", code).order("start_date", { ascending: false }),
    supabase.from("holiday_requests").select("id,start_date,end_date,review_status,reason").eq("employee_code", code).eq("review_status", "pending"),
    isHr ? supabase.from("attendance_adjustments").select("id,work_date,field_name,old_value,new_value,reason,created_at").eq("employee_code", code).order("created_at", { ascending: false }).limit(15) : Promise.resolve({ data: [], error: null }),
  ]);

  const rows = (daily.data ?? []) as DailyRow[];
  const worked = rows.reduce((a, r) => a + r.worked_minutes, 0);
  const regular = rows.reduce((a, r) => a + r.regular_minutes, 0);
  const overtime = rows.reduce((a, r) => a + r.overtime_minutes, 0);
  const paid = rows.reduce((a, r) => a + paidMinutes(r.overtime_minutes, r.overtime_rate_multiplier), 0);
  const team = emp.team_members.find((m) => m.assigned_until === null) as unknown as { teams: { name: string; departments: { name: string } | null } | null } | undefined;
  const latest = scans.data?.[0];
  const inside = latest?.type === "IN";
  const thisYear = (leaves.data ?? []).filter((l) => l.start_date.startsWith(year));
  const annualDays = thisYear.filter((l) => l.leave_type === "holiday").reduce((a, l) => a + leaveDays(l.start_date, l.end_date), 0);
  const sickDays = thisYear.filter((l) => l.leave_type === "sick_leave").reduce((a, l) => a + leaveDays(l.start_date, l.end_date), 0);
  const hoursBars = [...rows].filter((r) => r.worked_minutes > 0).sort((a, b) => a.work_date.localeCompare(b.work_date))
    .map((r) => ({ label: dayNumber(r.work_date), title: r.work_date, values: { regular: Math.round((r.regular_minutes / 60) * 10) / 10, overtime: Math.round((r.overtime_minutes / 60) * 10) / 10 } }));
  const err = daily.error?.message ?? scans.error?.message ?? leaves.error?.message;

  return (
    <>
      <PageTitle title={emp.name} description={`${emp.code} · ${emp.role || "No position"}`}>
        <Link className={btnGhost} href="/employees">← Directory</Link>
      </PageTitle>
      {err && <QueryError message={err} />}

      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="Employee">
          <dl className="space-y-3 p-5 text-sm">
            {[["Employee ID", emp.code], ["Full name", emp.name], ["Job title", emp.role || "—"], ["Team", team?.teams?.name ?? "Unassigned"], ["Department", team?.teams?.departments?.name ?? "—"], ["Status", emp.employment_status === "suspended" ? "Suspended" : emp.employment_status === "resigned" ? "Resigned" : emp.active ? "Active" : "Inactive"], ["Joined", emp.joining_date ? fmtDate(emp.joining_date) : "Not set"], ["Registered", fmtDate(emp.created_at.slice(0, 10))]].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4"><dt className="text-slate-500">{k}</dt><dd dir="auto" className="font-medium text-slate-800">{v}</dd></div>
            ))}
            {scans.data && <div className="flex justify-between gap-4"><dt className="text-slate-500">Gate now</dt><dd className={`font-medium ${inside ? "text-emerald-700" : "text-slate-700"}`}>{latest ? (inside ? `Inside since ${fmtTime(latest.scanned_at)}` : `Left at ${fmtTime(latest.scanned_at)}`) : "No scans yet"}</dd></div>}
          </dl>
        </Card>
        <div className="grid grid-cols-2 gap-4 lg:col-span-2">
          <Stat label="Working hours" value={fmtMinutes(worked)} hint={monthLabel(month)} />
          <Stat label="Regular hours" value={fmtMinutes(regular)} hint="Up to 8 h per day" />
          <Stat label="Overtime hours" value={fmtMinutes(overtime)} hint="Actual overtime worked" />
          <Stat label="Paid overtime hours" value={fmtMinutes(paid)} hint="Overtime × 1.5 (Fridays and holidays × 2)" />
        </div>
      </div>

      <div className="mt-6 grid grid-cols-3 gap-4">
        <Stat label="Annual leave left" value={Number(balance.data?.annual_balance ?? 0)} hint="days" />
        <Stat label="Annual used" value={Number(balance.data?.annual_used_this_year ?? 0)} hint={`days in ${year}`} />
        <Stat label="Sick taken" value={Number(balance.data?.sick_taken_this_year ?? 0)} hint={`days in ${year}`} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        {isHr && <Card title="Edit record" className="h-fit"><RecordForm key={`${emp.name}|${emp.role}|${emp.joining_date}|${emp.employment_status}|${emp.active}`} emp={emp} /></Card>}
        {isHr && <Card title="Adjust leave balance" className="h-fit"><AdjustForm code={code} /></Card>}
        <Card title="Leave balance history" className="h-fit">
          {(ledger.data ?? []).length === 0 ? <Empty>No leave movements yet.</Empty> : (
            <ul className="max-h-96 divide-y divide-slate-100 overflow-y-auto">
              {(ledger.data ?? []).map((t) => <li key={t.id} className="px-5 py-2 text-sm text-slate-700"><span className="num font-semibold">{Number(t.days) > 0 ? "+" : ""}{Number(t.days)}</span> {t.leave_type}, {t.kind.replace("_", " ")}, <span className="num">{t.period}</span>{t.reason && <p className="text-xs text-slate-500">{t.reason}</p>}</li>)}
            </ul>
          )}
        </Card>
      </div>

      <MonthCalendar code={code} month={month} first={first} last={last} days={rows}
        late={(snaps.data ?? []).map((s) => s.work_date)} holidays={(holidays.data ?? []).map((h) => h.holiday_date)} />

      <Card title={`Hours per day, ${monthLabel(month)}`} className="mt-6">
        <div className="p-5">
          {hoursBars.length === 0 ? <Empty>No worked hours this month.</Empty> : (
            <StackedBars ariaLabel="Regular and overtime hours per day" data={hoursBars} unit=" h"
              refLine={{ value: 8, label: "8 h standard" }}
              series={[{ key: "regular", label: "Regular hours", color: STATUS_COLORS.regular }, { key: "overtime", label: "Overtime hours", color: STATUS_COLORS.overtime }]} />
          )}
        </div>
      </Card>

      <Card title={`Attendance, ${monthLabel(month)}`} className="mt-6" action={
        <div className="flex items-center gap-2 text-sm">
          <Link className={btnGhost} href={`/employees/${code}?m=${shiftMonth(month, -1)}`} aria-label="Previous month">‹</Link>
          <Link className={btnGhost} href={`/employees/${code}?m=${shiftMonth(month, 1)}`} aria-label="Next month">›</Link>
        </div>}>
        {rows.length === 0 ? <Empty>No attendance records this month.</Empty> : (
          <div className="overflow-x-auto"><table className="w-full">
            <thead className="border-b border-slate-100"><tr><th className={thCls}>Date</th><th className={thCls}>Status</th><th className={thCls}>In</th><th className={thCls}>Out</th><th className={thCls}>Worked</th><th className={thCls}>Regular</th><th className={thCls}>Overtime</th><th className={thCls}>Paid OT</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => (
                <tr key={r.id}><td className={`${tdCls} num`}>{fmtDate(r.work_date)}</td><td className={tdCls}><StatusBadge status={r.attendance_status} /></td>
                  <td className={`${tdCls} num`}>{fmtTime(r.first_in)}</td><td className={`${tdCls} num`}>{fmtTime(r.last_out)}</td><td className={`${tdCls} num`}>{fmtMinutes(r.worked_minutes)}</td>
                  <td className={`${tdCls} num`}>{fmtMinutes(r.regular_minutes)}</td><td className={`${tdCls} num`}>{r.overtime_minutes ? fmtMinutes(r.overtime_minutes) : "—"}</td>
                  <td className={`${tdCls} num`}>{r.overtime_minutes ? fmtMinutes(paidMinutes(r.overtime_minutes, r.overtime_rate_multiplier)) : "—"}</td></tr>
              ))}
            </tbody></table></div>
        )}
      </Card>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card title={`Leave history (${year}: ${annualDays} annual days, ${sickDays} sick days)`}>
          {(leaves.data ?? []).length === 0 && (requests.data ?? []).length === 0 ? <Empty>No leave recorded.</Empty> : (
            <ul className="divide-y divide-slate-100">
              {(requests.data ?? []).map((r) => <li key={`r${r.id}`} className="px-5 py-3 text-sm"><p className="num text-slate-800">{r.start_date} → {r.end_date} <span className="ml-2 text-amber-700">Annual leave, pending approval</span></p><p className="text-xs text-slate-500">{r.reason}</p></li>)}
              {(leaves.data ?? []).map((l) => <li key={l.id} className="px-5 py-3 text-sm"><p className="num text-slate-800">{l.start_date} → {l.end_date} <span className="ml-2 text-slate-500">{l.leave_type === "sick_leave" ? "Sick leave" : "Annual leave"}</span></p>{l.reason && <p className="text-xs text-slate-500">{l.reason}</p>}</li>)}
            </ul>
          )}
        </Card>
        {scans.data && (
          <Card title="Latest IN / OUT records">
            {scans.data.length === 0 ? <Empty>No scans yet.</Empty> : (
              <ul className="max-h-96 divide-y divide-slate-100 overflow-y-auto">
                {scans.data.map((s) => <li key={s.id} className="flex items-center justify-between px-5 py-2 text-sm"><span className={`font-semibold ${s.type === "IN" ? "text-emerald-700" : "text-slate-700"}`}>{s.type}</span><span className="num text-slate-600">{fmtDateTime(s.scanned_at)}</span><span className="text-xs text-slate-400">{s.device}</span></li>)}
              </ul>
            )}
          </Card>
        )}
      </div>

      {isHr && (adj.data ?? []).length > 0 && (
        <Card title="HR corrections" className="mt-6">
          <ul className="divide-y divide-slate-100">
            {(adj.data ?? []).map((a) => <li key={a.id} className="px-5 py-3 text-sm"><p className="text-slate-800"><span className="num">{a.work_date}</span> · {a.field_name.replace("_", " ")}: <span className="num text-slate-500">{a.old_value ?? "—"}</span> → <span className="num font-medium">{a.new_value}</span></p><p className="text-xs text-slate-500">{a.reason} · {fmtDateTime(a.created_at)}</p></li>)}
          </ul>
        </Card>
      )}
    </>
  );
}
