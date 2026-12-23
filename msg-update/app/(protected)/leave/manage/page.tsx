import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { removeHoliday } from "@/app/actions/hr";
import { PageTitle } from "@/components/page-title";
import { btnGhost, Card, Denied, Empty, QueryError, tdCls, thCls } from "@/components/ui";
import { fmtDate, todayKhartoum } from "@/lib/time";
import { HolidayForm, PolicyForm } from "./forms";

export default async function ManageLeavePage() {
  const { role } = await requireUser();
  if (!["system_admin", "hr_admin"].includes(role)) return <Denied what="leave management" />;
  const supabase = await createClient();
  const [holidays, policies, emps, balances] = await Promise.all([
    supabase.from("official_holidays").select("holiday_date,name").gte("holiday_date", `${todayKhartoum().slice(0, 4)}-01-01`).order("holiday_date").limit(60),
    supabase.from("leave_policies").select("id,effective_from,min_service_months,monthly_days,max_balance,carryover_max").eq("leave_type", "annual").order("effective_from", { ascending: false }),
    supabase.from("employees").select("code,name,joining_date").eq("active", true).order("code"),
    supabase.from("leave_balances").select("employee_code,annual_balance,annual_used_this_year,sick_taken_this_year"),
  ]);
  const error = holidays.error ?? policies.error ?? emps.error ?? balances.error;
  const bal = new Map((balances.data ?? []).map((b) => [b.employee_code, b]));
  const missing = (emps.data ?? []).filter((e) => !e.joining_date).length;

  return (
    <>
      <PageTitle title="Leave management" description="Official holidays, annual leave policy and balances.">
        <Link className={btnGhost} href="/leave">← Leave requests</Link>
      </PageTitle>
      {error && <QueryError message={error.message} />}

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <Card title="Official holidays">
            {(holidays.data ?? []).length === 0 ? <Empty>No holidays yet. Add the first one with the form.</Empty> : (
              <ul className="max-h-96 divide-y divide-slate-100 overflow-y-auto">
                {(holidays.data ?? []).map((h) => (
                  <li key={h.holiday_date} className="flex items-center justify-between gap-3 px-5 py-2 text-sm">
                    <span><span className="num text-slate-500">{fmtDate(h.holiday_date)}</span> <span dir="auto" className="ml-2 font-medium text-slate-800">{h.name}</span></span>
                    <form action={removeHoliday}><input type="hidden" name="date" value={h.holiday_date} /><button type="submit" className="text-red-700 hover:underline">Remove</button></form>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card title={missing ? `Balances (${missing} without a joining date)` : "Balances"}>
            <div className="overflow-x-auto"><table className="w-full">
              <thead className="border-b border-slate-100"><tr><th className={thCls}>Employee</th><th className={thCls}>Joined</th><th className={thCls}>Annual left</th><th className={thCls}>Annual used</th><th className={thCls}>Sick taken</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {(emps.data ?? []).map((e) => (
                  <tr key={e.code}>
                    <td className={tdCls}><Link className="underline" dir="auto" href={`/employees/${e.code}`}>{e.name}</Link></td>
                    <td className={`${tdCls} num`}>{e.joining_date ?? "Not set"}</td>
                    <td className={`${tdCls} num`}>{Number(bal.get(e.code)?.annual_balance ?? 0)}</td>
                    <td className={`${tdCls} num`}>{Number(bal.get(e.code)?.annual_used_this_year ?? 0)}</td>
                    <td className={`${tdCls} num`}>{Number(bal.get(e.code)?.sick_taken_this_year ?? 0)}</td>
                  </tr>
                ))}
              </tbody></table></div>
          </Card>
        </div>
        <div className="space-y-6">
          <Card title="Add a holiday"><HolidayForm /></Card>
          <Card title="Annual leave policy">
            <ul className="divide-y divide-slate-100 text-sm text-slate-700">
              {(policies.data ?? []).map((p) => (
                <li key={p.id} className="px-5 py-3">From <span className="num">{p.effective_from}</span>: {Number(p.monthly_days)} days a month after {p.min_service_months} months{p.max_balance ? `, maximum ${Number(p.max_balance)}` : ""}{p.carryover_max !== null ? `, carry over ${Number(p.carryover_max)}` : ""}</li>
              ))}
            </ul>
            <PolicyForm />
          </Card>
        </div>
      </div>
    </>
  );
}
