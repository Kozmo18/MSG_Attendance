import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import Link from "next/link";
import { PageTitle } from "@/components/page-title";
import { btnGhost, Card, Empty, QueryError, tdCls, thCls } from "@/components/ui";
import { fmtDateTime } from "@/lib/time";
import { AnnualLeaveForm, CancelLeaveForm, HolidayRequestForm, ReviewForm, SickLeaveForm } from "./forms";

type Req = { id: number; employee_code: string; start_date: string; end_date: string; leave_type: string; reason: string; review_status: string; submitted_at: string; review_note: string | null; employees: { name: string } | null };

export default async function LeavePage() {
  const { role } = await requireUser();
  if (role === "gatekeeper") return <p className="rounded-lg bg-red-50 p-4 text-sm text-red-700">You do not have access to leave.</p>;
  const isHr = ["system_admin", "hr_admin"].includes(role);
  const supabase = await createClient();

  const [reqs, leaves, emps, mine] = await Promise.all([
    supabase.from("holiday_requests").select("id,employee_code,leave_type,start_date,end_date,reason,review_status,submitted_at,review_note,employees(name)").order("submitted_at", { ascending: false }).limit(100),
    supabase.from("employee_leaves").select("id,employee_code,leave_type,start_date,end_date,reason,employees(name)").order("start_date", { ascending: false }).limit(100),
    supabase.from("employees").select("code,name").eq("active", true).order("code"),
    role === "supervisor" ? supabase.from("team_supervisors").select("team_id").eq("active", true) : Promise.resolve({ data: [] as { team_id: number }[], error: null }),
  ]);
  const requests = (reqs.data ?? []) as unknown as Req[];
  const pending = requests.filter((r) => r.review_status === "pending");
  const error = reqs.error?.message ?? leaves.error?.message ?? emps.error?.message;

  // Supervisors pick employees currently in their teams (RLS already limits the list).
  let teamOf: Record<string, number> = {};
  if (role === "supervisor") {
    const teamIds = (mine.data ?? []).map((t) => t.team_id);
    const tm = await supabase.from("team_members").select("employee_code,team_id").in("team_id", teamIds.length ? teamIds : [-1]).is("assigned_until", null);
    teamOf = Object.fromEntries((tm.data ?? []).map((m) => [m.employee_code, m.team_id]));
  }
  const options = (emps.data ?? []).filter((e) => role !== "supervisor" || teamOf[e.code]).map((e) => ({ code: e.code, name: e.name, team_id: teamOf[e.code] }));

  return (
    <>
      <PageTitle title="Leave" description={isHr ? "Record annual and sick leave, and review supervisor requests." : "Request annual or sick leave for employees in your team."}>
        {isHr && <Link className={btnGhost} href="/leave/manage">Holidays, policy and balances</Link>}
      </PageTitle>
      {error && <QueryError message={error} />}

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          {isHr && (
            <Card title={`Waiting for review (${pending.length})`}>
              {pending.length === 0 ? <Empty>No pending requests.</Empty> : (
                <ul className="divide-y divide-slate-100">
                  {pending.map((r) => (
                    <li key={r.id} className="px-5 py-4">
                      <p className="text-sm font-medium text-slate-800"><span dir="auto">{r.employees?.name ?? r.employee_code}</span> <span className="num text-xs text-slate-400">{r.employee_code}</span></p>
                      <p className="num mt-0.5 text-sm text-slate-600">{r.leave_type === "sick_leave" ? "Sick leave" : "Annual leave"}, {r.start_date} → {r.end_date}</p>
                      <p className="mt-1 text-sm text-slate-500">{r.reason}</p>
                      <ReviewForm id={r.id} />
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}
          <Card title="Leave requests">
            {requests.length === 0 ? <Empty>No requests yet.</Empty> : (
              <div className="overflow-x-auto"><table className="w-full">
                <thead className="border-b border-slate-100"><tr><th className={thCls}>Employee</th><th className={thCls}>Type</th><th className={thCls}>Dates</th><th className={thCls}>Status</th><th className={thCls}>Submitted</th></tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {requests.map((r) => (
                    <tr key={r.id}><td className={tdCls} dir="auto">{r.employees?.name ?? r.employee_code}</td><td className={tdCls}>{r.leave_type === "sick_leave" ? "Sick" : "Annual"}</td><td className={`${tdCls} num`}>{r.start_date} → {r.end_date}</td>
                      <td className={tdCls}><span className={r.review_note?.includes("Cancelled") ? "text-slate-500" : r.review_status === "approved" ? "text-emerald-700" : r.review_status === "rejected" ? "text-red-700" : "text-amber-700"}>{r.review_note?.includes("Cancelled") ? "cancelled" : r.review_status}</span>{r.review_note && <span className="ml-1 text-xs text-slate-400">— {r.review_note}</span>}</td>
                      <td className={`${tdCls} num`}>{fmtDateTime(r.submitted_at)}</td></tr>
                  ))}
                </tbody></table></div>
            )}
          </Card>
          <Card title="Recorded leave">
            {(leaves.data ?? []).length === 0 ? <Empty>No leave recorded.</Empty> : (
              <div className="overflow-x-auto"><table className="w-full">
                <thead className="border-b border-slate-100"><tr><th className={thCls}>Employee</th><th className={thCls}>Type</th><th className={thCls}>Dates</th>{isHr && <th className={thCls}></th>}</tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {(leaves.data as unknown as { id: number; employee_code: string; leave_type: string; start_date: string; end_date: string; employees: { name: string } | null }[]).map((l) => (
                    <tr key={l.id}><td className={tdCls} dir="auto">{l.employees?.name ?? l.employee_code}</td><td className={tdCls}>{l.leave_type === "sick_leave" ? "Sick leave" : "Annual leave"}</td><td className={`${tdCls} num`}>{l.start_date} → {l.end_date}</td>{isHr && <td className={tdCls}><CancelLeaveForm id={l.id} /></td>}</tr>
                  ))}
                </tbody></table></div>
            )}
          </Card>
        </div>
        {role === "supervisor" ? <HolidayRequestForm options={options} /> : <div className="space-y-6"><AnnualLeaveForm options={options} /><SickLeaveForm options={options} /></div>}
      </div>
    </>
  );
}
