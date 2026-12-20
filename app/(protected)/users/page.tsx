import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { PageTitle } from "@/components/page-title";
import { Card, Denied, Empty, QueryError } from "@/components/ui";
import { fmtDateTime } from "@/lib/time";
import { InviteForm, UserRow } from "./forms";

export default async function UsersPage() {
  const { role } = await requireUser();
  if (role !== "system_admin") return <Denied what="user management" />;

  const supabase = await createClient();
  let users: Awaited<ReturnType<ReturnType<typeof createAdminClient>["auth"]["admin"]["listUsers"]>>["data"]["users"] = [];
  let loadError = "";
  try {
    const { data, error } = await createAdminClient().auth.admin.listUsers({ perPage: 200 });
    if (error) loadError = error.message; else users = data.users;
  } catch (e) { loadError = (e as Error).message; }

  const [roles, sup, teams] = await Promise.all([
    supabase.from("user_roles").select("user_id,role"),
    supabase.from("team_supervisors").select("id,user_id,team_id,active,teams(name)").eq("active", true),
    supabase.from("teams").select("id,name").eq("active", true),
  ]);
  const roleOf = new Map((roles.data ?? []).map((r) => [r.user_id, r.role as string]));
  const teamsOf = new Map<string, { id: number; name: string }[]>();
  for (const s of (sup.data ?? []) as unknown as { id: number; user_id: string; teams: { name: string } | null }[]) {
    teamsOf.set(s.user_id, [...(teamsOf.get(s.user_id) ?? []), { id: s.id, name: s.teams?.name ?? "Team" }]);
  }

  const rows = users.map((u) => {
    const banned = u.banned_until ? new Date(u.banned_until) > new Date() : false;
    const status = banned ? "Disabled" : u.user_metadata?.needs_setup === true ? "Invited" : "Active";
    return { id: u.id, email: u.email ?? "", name: String(u.user_metadata?.full_name ?? ""), title: String(u.user_metadata?.job_title ?? ""), role: roleOf.get(u.id) ?? "none", status, last: u.last_sign_in_at ?? null, teams: teamsOf.get(u.id) ?? [] };
  }).sort((a, b) => a.email.localeCompare(b.email));

  return (
    <>
      <PageTitle title="Users & roles" description="Invite HR, supervisors and gatekeepers, assign roles, and control access." />
      {!process.env.SUPABASE_SERVICE_ROLE_KEY && (
        <div role="alert" className="mb-5 rounded-xl border border-amber-300 bg-amber-50 p-5 text-sm text-amber-950">
          <p className="font-semibold">One-time setup needed before accounts can be created</p>
          <ol className="mt-2 list-decimal space-y-1 pl-5">
            <li>In Supabase open Project Settings, then API Keys, and copy the <span className="font-mono">service_role</span> (secret) key.</li>
            <li>Add it to the app as <span className="font-mono">SUPABASE_SERVICE_ROLE_KEY</span>: in <span className="font-mono">.env.local</span>, or in your hosting service&apos;s environment variables.</li>
            <li>Restart the app (or redeploy). Never put this key in a variable that starts with NEXT_PUBLIC_.</li>
          </ol>
        </div>
      )}
      {process.env.SUPABASE_SERVICE_ROLE_KEY && loadError && <QueryError message={loadError} />}
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <Card title={`Accounts (${rows.length})`}>
          {rows.length === 0 ? <Empty>No accounts yet.</Empty> : (
            <ul className="divide-y divide-slate-100">
              {rows.map((r) => <UserRow key={r.id} user={r} teams={teams.data ?? []} lastSeen={r.last ? fmtDateTime(r.last) : "Never"} />)}
            </ul>
          )}
        </Card>
        <InviteForm />
      </div>
      <p className="mt-4 text-xs text-slate-500">The invite link signs the person in once and takes them to account setup (name, job title, password). System Administrator accounts are not editable here.</p>
    </>
  );
}
