import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageTitle } from "@/components/page-title";
import { btnGhost, Card, Denied, Empty, inputCls, QueryError, StatusBadge, tdCls, thCls } from "@/components/ui";
import { addDays, fmtDate, fmtDateTime, fmtMinutes, fmtTime, isFriday, isStale, isValidDate, paidMinutes, todayKhartoum } from "@/lib/time";
import type { DailyRow } from "@/lib/types";
import { CorrectionForm } from "./correction-form";

export default async function AttendancePage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const { role } = await requireUser();
  if (role === "gatekeeper") return <Denied what="attendance" />;
  const sp = await searchParams;
  const today = todayKhartoum();
  const date = isValidDate(sp.date) ? sp.date : today;
  const friday = isFriday(date);
  const canCorrect = ["system_admin", "hr_admin"].includes(role);
  const canRequest = role === "supervisor";

  const supabase = await createClient();
  const snaps = await supabase.from("attendance_snapshots").select("employee_code,classification,late_minutes").eq("work_date", date);
  const late = new Map((snaps.data ?? []).filter((s) => s.classification === "late").map((s) => [s.employee_code, s.late_minutes]));
  const [emps, daily, adj] = await Promise.all([
    supabase.from("employees").select("code,name,role").eq("active", true).order("code"),
    supabase.from("attendance_daily").select("*").eq("work_date", date),
    canCorrect
      ? supabase.from("attendance_adjustments").select("id,employee_code,field_name,old_value,new_value,reason,created_at").eq("work_date", date).order("created_at", { ascending: false })
      : Promise.resolve({ data: [], error: null }),
  ]);

  const byCode = new Map((daily.data as DailyRow[] | null ?? []).map((r) => [r.employee_code, r]));
  const roster = emps.data ?? [];
  const error = emps.error?.message ?? daily.error?.message ?? adj.error?.message;

  return (
    <>
      <PageTitle title="Attendance" description={`${fmtDate(date)}${friday ? " · Friday: all hours are overtime at 2×" : ""}`}>
        <form className="flex items-center gap-2">
          <Link className={btnGhost} href={`/attendance?date=${addDays(date, -1)}`} aria-label="Previous day">‹</Link>
          <input type="date" name="date" defaultValue={date} max={today} className={`${inputCls} w-auto`} aria-label="Work date" />
          <button className={btnGhost}>Go</button>
          <Link className={btnGhost} href={`/attendance?date=${addDays(date, 1)}`} aria-label="Next day">›</Link>
        </form>
      </PageTitle>
      {error && <QueryError message={error} />}

      <Card>
        {roster.length === 0 ? <Empty>No employees to show.</Empty> : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="border-b border-slate-100">
                <tr><th className={thCls}>Employee</th><th className={thCls}>Status</th><th className={thCls}>In</th><th className={thCls}>Out</th><th className={thCls}>Worked</th><th className={thCls}>Regular</th><th className={thCls}>Overtime</th><th className={thCls}>Paid OT</th><th className={thCls}>Outside</th>{(canCorrect || canRequest) && <th className={thCls}></th>}</tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {roster.map((e) => {
                  const r = byCode.get(e.code);
                  const noRecordStatus = friday ? "not_attended" : "none";
                  return (
                    <tr key={e.code}>
                      <td className={tdCls}><Link href={`/employees/${e.code}`} dir="auto" className="font-medium text-slate-800 hover:underline">{e.name}</Link><span className="num ml-2 text-xs text-slate-400">{e.code}</span></td>
                      <td className={tdCls}><StatusBadge status={r && r.attendance_status === "present" && !r.last_out && r.first_in && isStale(r.first_in) ? "incomplete" : (r?.attendance_status ?? noRecordStatus)} />{late.has(e.code) && <span className="ml-2 text-xs font-semibold text-amber-700">Late {late.get(e.code)} min</span>}</td>
                      <td className={`${tdCls} num`}>{fmtTime(r?.first_in)}</td>
                      <td className={`${tdCls} num`}>{fmtTime(r?.last_out)}</td>
                      <td className={`${tdCls} num`}>{r ? fmtMinutes(r.worked_minutes) : "—"}</td>
                      <td className={`${tdCls} num`}>{r ? fmtMinutes(r.regular_minutes) : "—"}</td>
                      <td className={`${tdCls} num`}>{r && r.overtime_minutes > 0 ? fmtMinutes(r.overtime_minutes) : "—"}</td>
                      <td className={`${tdCls} num`}>{r && r.overtime_minutes > 0 ? `${fmtMinutes(paidMinutes(r.overtime_minutes, r.overtime_rate_multiplier))} (×${r.overtime_rate_multiplier})` : "—"}</td>
                      <td className={`${tdCls} num`}>{r ? (r.outside_since && !isStale(r.outside_since) && Date.now() - new Date(r.outside_since).getTime() < 12 * 3_600_000 ? `Out since ${fmtTime(r.outside_since)}` : fmtMinutes(r.outside_minutes)) : "—"}</td>
                      {canRequest && <td className={tdCls}>{r ? <Link className={btnGhost} href={`/corrections?emp=${e.code}&date=${date}`}>Request correction</Link> : <span className="text-xs text-slate-400">No record</span>}</td>}
                      {canCorrect && <td className={tdCls}>{r ? <CorrectionForm code={e.code} date={date} current={r.attendance_status} /> : <span className="text-xs text-slate-400">No row to correct</span>}</td>}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <p className="mt-3 text-xs text-slate-500">Worked time is the span from first IN to last OUT. Time spent outside the factory is shown separately and is not deducted.{!friday && " Absences are generated at 19:05 for days without scans, leave or corrections."}</p>

      {canCorrect && (
        <Card title="Corrections on this date" className="mt-6">
          {(adj.data ?? []).length === 0 ? <Empty>No corrections recorded.</Empty> : (
            <ul className="divide-y divide-slate-100">
              {(adj.data ?? []).map((a) => (
                <li key={a.id} className="px-5 py-3 text-sm">
                  <p className="text-slate-800"><span className="num font-medium">{a.employee_code}</span> · {a.field_name.replace("_", " ")}: <span className="num text-slate-500">{a.old_value ?? "—"}</span> → <span className="num font-medium">{a.new_value}</span></p>
                  <p className="text-xs text-slate-500">{a.reason} · {fmtDateTime(a.created_at)}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
    </>
  );
}
