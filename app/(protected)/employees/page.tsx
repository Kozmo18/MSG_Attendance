import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageTitle } from "@/components/page-title";
import { btnGhost, Card, Empty, inputCls, QueryError, tdCls, thCls } from "@/components/ui";
import { AddEmployeeForm, ReassignForm } from "./forms";
import { setEmployeeActive } from "@/app/actions/employees";
import { SubmitButton } from "@/components/form-bits";

type Row = { code: string; name: string; role: string; active: boolean; team_members: { assigned_until: string | null; teams: { id: number; name: string } | null }[] };

export default async function EmployeesPage({ searchParams }: { searchParams: Promise<{ q?: string; all?: string }> }) {
  const { role } = await requireUser();
  const { q = "", all } = await searchParams;
  const canManage = ["system_admin", "hr_admin"].includes(role);
  const supabase = await createClient();

  let query = supabase.from("employees").select("code,name,role,active,team_members(assigned_until,teams(id,name))").order("code");
  if (!all) query = query.eq("active", true);
  const term = q.trim().replace(/[%,()]/g, "");
  if (term) query = query.or(`name.ilike.%${term}%,code.ilike.%${term}%`);
  const [{ data, error }, teamsRes] = await Promise.all([query, supabase.from("teams").select("id,name").eq("active", true)]);
  // Suggestions for the add form: every position already in use, plus the usual three.
  const used = await supabase.from("employees").select("role");
  const positions = [...new Set(["Worker", "Operator", "Engineer", ...(used.data ?? []).map((e) => e.role as string)])].filter(Boolean).sort();
  const rows = (data ?? []) as unknown as Row[];
  const teams = teamsRes.data ?? [];

  return (
    <>
      <PageTitle title="Employees" description={canManage ? "Directory, team assignment and activation." : "Employees in your teams."} />
      {error && <QueryError message={error.message} />}

      <form className="mb-4 flex flex-wrap gap-2" role="search">
        <input name="q" defaultValue={q} placeholder="Search name or code" className={`${inputCls} max-w-xs`} aria-label="Search employees" />
        {all && <input type="hidden" name="all" value="1" />}
        <button className={btnGhost}>Search</button>
        <a className={btnGhost} href={all ? `/employees${q ? `?q=${encodeURIComponent(q)}` : ""}` : `/employees?all=1${q ? `&q=${encodeURIComponent(q)}` : ""}`}>
          {all ? "Hide inactive" : "Show inactive"}
        </a>
      </form>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <Card>
          {rows.length === 0 ? <Empty>No employees match.</Empty> : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="border-b border-slate-100"><tr><th className={thCls}>Code</th><th className={thCls}>Name</th><th className={thCls}>Position</th><th className={thCls}>Team</th>{canManage && <th className={thCls}>Manage</th>}</tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((r) => {
                    const current = r.team_members.find((m) => m.assigned_until === null)?.teams;
                    return (
                      <tr key={r.code} className={r.active ? "" : "opacity-60"}>
                        <td className={`${tdCls} num font-medium`}><Link className="text-blue-700 hover:underline" href={`/employees/${r.code}`}>{r.code}</Link></td>
                        <td className={tdCls} dir="auto"><Link className="hover:underline" href={`/employees/${r.code}`}>{r.name}</Link>{!r.active && <span className="ml-2 text-xs text-slate-400">inactive</span>}</td>
                        <td className={tdCls}>{r.role || "—"}</td>
                        <td className={tdCls}>{current?.name ?? <span className="text-amber-700">Unassigned</span>}</td>
                        {canManage && (
                          <td className={tdCls}>
                            <div className="flex flex-wrap items-center gap-2">
                              <ReassignForm code={r.code} teams={teams} />
                              <form action={setEmployeeActive}>
                                <input type="hidden" name="code" value={r.code} />
                                <input type="hidden" name="active" value={String(!r.active)} />
                                <SubmitButton className={btnGhost}>{r.active ? "Deactivate" : "Reactivate"}</SubmitButton>
                              </form>
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
        {canManage && <AddEmployeeForm teams={teams} positions={positions} />}
      </div>
    </>
  );
}
