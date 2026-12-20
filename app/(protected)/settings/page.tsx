import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageTitle } from "@/components/page-title";
import { Card, Denied, QueryError, Stat } from "@/components/ui";

export default async function SettingsPage() {
  const { role, user } = await requireUser();
  if (role !== "system_admin") return <Denied what="system settings" />;
  const supabase = await createClient();
  const count = (t: string) => supabase.from(t).select("*", { count: "exact", head: true });
  const [emps, cards, scans, teams, sup, leaves] = await Promise.all([
    count("employees"), count("cards"), count("scans"), count("teams"), supabase.from("team_supervisors").select("*", { count: "exact", head: true }).eq("active", true), count("employee_leaves"),
  ]);
  const err = [emps, cards, scans, teams, sup, leaves].find((r) => r.error)?.error?.message;

  return (
    <>
      <PageTitle title="System" description="Read-only status of the connected database." />
      {err && <QueryError message={err} />}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <Stat label="Employees" value={emps.count ?? "—"} />
        <Stat label="Visitor and contractor cards" value={cards.count ?? "—"} />
        <Stat label="Recorded scans" value={scans.count ?? "—"} />
        <Stat label="Teams" value={teams.count ?? "—"} />
        <Stat label="Active supervisor assignments" value={sup.count ?? "—"} hint="A supervisor needs a role and a team" />
        <Stat label="Leave records" value={leaves.count ?? "—"} />
      </div>
      <Card title="Account" className="mt-6">
        <dl className="grid gap-3 p-5 text-sm sm:grid-cols-2">
          <div><dt className="text-slate-500">Signed in as</dt><dd className="font-medium text-slate-800" dir="ltr">{user.email}</dd></div>
          <div><dt className="text-slate-500">Role</dt><dd className="font-medium text-slate-800">System Administrator</dd></div>
        </dl>
      </Card>
      <p className="mt-4 text-xs text-slate-500">Creating users and assigning roles is done in the Supabase dashboard (Authentication, then the user_roles and team_supervisors tables). The browser app cannot write those tables by design.</p>
    </>
  );
}
