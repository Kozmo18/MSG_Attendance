import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type AppRole = "system_admin" | "hr_admin" | "supervisor" | "gatekeeper";

export async function getCurrentUserAndRole() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return { user: null, role: null as AppRole | null };

  // Assumes public.user_roles has user_id and role columns, as in the existing database.
  const { data: roleRows, error: roleError } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", user.id);

  if (roleError) {
    console.error("Could not load user role:", roleError.message);
    return { user, role: null as AppRole | null };
  }

  // A user may hold several roles; the highest-privilege one drives the UI.
  // The database (RLS + functions) still enforces every permission independently.
  const priority: AppRole[] = ["system_admin", "hr_admin", "supervisor", "gatekeeper"];
  const held = (roleRows ?? []).map((r) => r.role as AppRole);
  const role = priority.find((r) => held.includes(r)) ?? null;
  return { user, role };
}

export async function requireUser() {
  const { user, role } = await getCurrentUserAndRole();
  if (!user) redirect("/login");
  // Invited accounts must finish their profile before using the app.
  if (user.user_metadata?.needs_setup === true) redirect("/setup-account");
  if (!role) redirect("/access-denied");
  return { user, role };
}
