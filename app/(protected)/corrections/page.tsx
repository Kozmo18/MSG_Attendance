import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageTitle } from "@/components/page-title";
import { Card, Denied, Empty, QueryError, tdCls, thCls } from "@/components/ui";
import { fmtDate, fmtDateTime, isValidDate } from "@/lib/time";
import { RequestForm, ReviewForm } from "./forms";

type Req = { id: number; employee_code: string; work_date: string; field_name: string; proposed_value: string; reason: string; review_status: string; submitted_at: string; review_note: string | null; employees: { name: string } | null };

const fieldLabel = (f: string) => (f === "first_in" ? "Sign-in" : "Sign-out");
const statusTone = (s: string) => (s === "approved" ? "text-emerald-700" : s === "rejected" ? "text-red-700" : "text-amber-700");

export default async function CorrectionsPage({ searchParams }: { searchParams: Promise<{ emp?: string; date?: string; field?: string }> }) {
  const { role } = await requireUser();
  if (role === "gatekeeper") return <Denied what="correction requests" />;
  const sp = await searchParams;
  const isHr = ["system_admin", "hr_admin"].includes(role);
  const supabase = await createClient();

  const [reqs, emps] = await Promise.all([
    supabase.from("attendance_correction_requests").select("id,employee_code,work_date,field_name,proposed_value,reason,review_status,submitted_at,review_note,employees(name)").order("submitted_at", { ascending: false }).limit(100),
    role === "supervisor" ? supabase.from("employees").select("code,name").eq("active", true).order("code") : Promise.resolve({ data: [] as { code: string; name: string }[], error: null }),
  ]);
  const rows = (reqs.data ?? []) as unknown as Req[];
  const pending = rows.filter((r) => r.review_status === "pending");
  const error = reqs.error?.message ?? emps.error?.message;

  return (
    <>
      <PageTitle title="Attendance corrections" description={isHr ? "Review sign-in and sign-out corrections requested by supervisors." : "Ask HR to correct a missed or wrong sign-in or sign-out."} />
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
                      <p className="num mt-0.5 text-sm text-slate-600">{fmtDate(r.work_date)} · {fieldLabel(r.field_name)} → <span className="font-semibold">{fmtDateTime(r.proposed_value)}</span></p>
                      <p className="mt-1 text-sm text-slate-500">{r.reason}</p>
                      <ReviewForm id={r.id} />
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}
          <Card title={isHr ? "History" : "My requests"}>
            {rows.length === 0 ? <Empty>No requests yet.</Empty> : (
              <div className="overflow-x-auto"><table className="w-full">
                <thead className="border-b border-slate-100"><tr><th className={thCls}>Employee</th><th className={thCls}>Shift date</th><th className={thCls}>Change</th><th className={thCls}>Status</th><th className={thCls}>Sent</th></tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((r) => (
                    <tr key={r.id}><td className={tdCls} dir="auto">{r.employees?.name ?? r.employee_code}</td><td className={`${tdCls} num`}>{r.work_date}</td>
                      <td className={`${tdCls} num`}>{fieldLabel(r.field_name)} {fmtDateTime(r.proposed_value)}</td>
                      <td className={tdCls}><span className={statusTone(r.review_status)}>{r.review_status}</span>{r.review_note && <span className="ml-1 text-xs text-slate-400">— {r.review_note}</span>}</td>
                      <td className={`${tdCls} num`}>{fmtDateTime(r.submitted_at)}</td></tr>
                  ))}
                </tbody></table></div>
            )}
          </Card>
        </div>
        {role === "supervisor" && (
          <RequestForm options={emps.data ?? []} defaults={{ emp: sp.emp ?? "", date: isValidDate(sp.date) ? sp.date : "", field: sp.field === "first_in" ? "first_in" : "last_out" }} />
        )}
      </div>
    </>
  );
}
