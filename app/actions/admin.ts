"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ActionState } from "@/lib/types";

const ASSIGNABLE = ["hr_admin", "supervisor", "gatekeeper"];

async function guard() {
  const { role, user } = await requireUser();
  if (role !== "system_admin") throw new Error("Only the System Administrator can manage users.");
  return user;
}

async function origin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? (host?.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

/** One-time link the admin copies and sends (WhatsApp, SMS, email). No email service needed. */
async function makeLink(email: string, kind: "invite" | "recovery") {
  const admin = createAdminClient();
  const attempts = kind === "invite" ? (["invite", "magiclink"] as const) : (["recovery"] as const);
  let lastError = "";
  for (const type of attempts) {
    const { data, error } = type === "invite"
      ? await admin.auth.admin.generateLink({ type: "invite", email, options: { data: { needs_setup: true } } })
      : await admin.auth.admin.generateLink({ type, email });
    if (!error && data?.properties?.hashed_token) {
      return { link: `${await origin()}/auth/confirm?token_hash=${data.properties.hashed_token}&type=${type}`, userId: data.user?.id };
    }
    lastError = error?.message ?? "No token returned";
  }
  return { error: lastError };
}

async function targetIsAdmin(userId: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("user_roles").select("role").eq("user_id", userId);
  return (data ?? []).some((r) => r.role === "system_admin");
}

export async function inviteUser(_p: ActionState, form: FormData): Promise<ActionState> {
  try { await guard(); } catch (e) { return { ok: false, message: (e as Error).message }; }
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const role = String(form.get("role") ?? "");
  if (!/^\S+@\S+\.\S+$/.test(email)) return { ok: false, message: "Enter a valid email address." };
  if (!ASSIGNABLE.includes(role)) return { ok: false, message: "Choose a role." };

  let made;
  try { made = await makeLink(email, "invite"); } catch (e) { return { ok: false, message: (e as Error).message }; }
  if ("error" in made || !made.userId) return { ok: false, message: `Could not create the account: ${"error" in made ? made.error : "unknown error"}` };

  const supabase = await createClient();
  const { error } = await supabase.from("user_roles").insert({ user_id: made.userId, role });
  if (error && error.code !== "23505") return { ok: false, message: `Account created but the role was not saved: ${error.message}` };
  revalidatePath("/users");
  return { ok: true, message: `Invite ready for ${email}. Send them this link; it works once and expires.`, link: made.link };
}

export async function newLink(_p: ActionState, form: FormData): Promise<ActionState> {
  try { await guard(); } catch (e) { return { ok: false, message: (e as Error).message }; }
  const email = String(form.get("email"));
  const kind = form.get("kind") === "recovery" ? "recovery" : "invite";
  let made;
  try { made = await makeLink(email, kind); } catch (e) { return { ok: false, message: (e as Error).message }; }
  if ("error" in made) return { ok: false, message: made.error ?? "Could not create link." };
  return { ok: true, message: kind === "invite" ? "New setup link:" : "Password reset link:", link: made.link };
}

export async function changeRole(_p: ActionState, form: FormData): Promise<ActionState> {
  let me;
  try { me = await guard(); } catch (e) { return { ok: false, message: (e as Error).message }; }
  const userId = String(form.get("user_id"));
  const role = String(form.get("role"));
  if (!ASSIGNABLE.includes(role)) return { ok: false, message: "Choose a role." };
  if (userId === me.id) return { ok: false, message: "You cannot change your own role." };
  if (await targetIsAdmin(userId)) return { ok: false, message: "System Administrator accounts cannot be changed here." };

  const supabase = await createClient();
  const del = await supabase.from("user_roles").delete().eq("user_id", userId);
  if (del.error) return { ok: false, message: del.error.message };
  const ins = await supabase.from("user_roles").insert({ user_id: userId, role });
  if (ins.error) return { ok: false, message: ins.error.message };
  // Team access follows the supervisor role: switching away must also end team assignments.
  if (role !== "supervisor") await supabase.from("team_supervisors").update({ active: false }).eq("user_id", userId);
  revalidatePath("/users");
  return { ok: true, message: "Role updated." };
}

export async function setUserActive(_p: ActionState, form: FormData): Promise<ActionState> {
  let me;
  try { me = await guard(); } catch (e) { return { ok: false, message: (e as Error).message }; }
  const userId = String(form.get("user_id"));
  const active = form.get("active") === "true";
  if (userId === me.id) return { ok: false, message: "You cannot disable your own account." };
  if (await targetIsAdmin(userId)) return { ok: false, message: "System Administrator accounts cannot be changed here." };
  const { error } = await createAdminClient().auth.admin.updateUserById(userId, { ban_duration: active ? "none" : "876000h" });
  if (error) return { ok: false, message: error.message };
  revalidatePath("/users");
  return { ok: true, message: active ? "Account enabled." : "Account disabled." };
}

export async function assignTeam(_p: ActionState, form: FormData): Promise<ActionState> {
  try { await guard(); } catch (e) { return { ok: false, message: (e as Error).message }; }
  const userId = String(form.get("user_id"));
  const teamId = Number(form.get("team_id"));
  if (!teamId) return { ok: false, message: "Choose a team." };
  const supabase = await createClient();
  const existing = await supabase.from("team_supervisors").select("id").eq("user_id", userId).eq("team_id", teamId).maybeSingle();
  const res = existing.data
    ? await supabase.from("team_supervisors").update({ active: true }).eq("id", existing.data.id)
    : await supabase.from("team_supervisors").insert({ user_id: userId, team_id: teamId, active: true });
  if (res.error) return { ok: false, message: res.error.message };
  revalidatePath("/users");
  return { ok: true, message: "Team assigned." };
}

export async function removeTeam(form: FormData): Promise<void> {
  try { await guard(); } catch { return; }
  const supabase = await createClient();
  await supabase.from("team_supervisors").update({ active: false }).eq("id", Number(form.get("id")));
  revalidatePath("/users");
}

/** Create the account immediately with a temporary password. The person must change it and complete their profile on first sign-in. */
export async function createUser(_p: ActionState, form: FormData): Promise<ActionState> {
  try { await guard(); } catch (e) { return { ok: false, message: (e as Error).message }; }
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const role = String(form.get("role") ?? "");
  const full_name = String(form.get("full_name") ?? "").trim();
  const job_title = String(form.get("job_title") ?? "").trim();
  const password = String(form.get("password") ?? "");
  if (!/^\S+@\S+\.\S+$/.test(email)) return { ok: false, message: "Enter a valid email address." };
  if (!ASSIGNABLE.includes(role)) return { ok: false, message: "Choose a role." };
  if (!full_name) return { ok: false, message: "Enter the person's full name." };
  if (password.length < 8) return { ok: false, message: "The temporary password must be at least 8 characters." };

  let admin;
  try { admin = createAdminClient(); } catch (e) { return { ok: false, message: (e as Error).message }; }
  const created = await admin.auth.admin.createUser({
    email, password, email_confirm: true,
    user_metadata: { full_name, job_title, needs_setup: true },
  });
  if (created.error || !created.data.user) {
    return { ok: false, message: created.error?.message.toLowerCase().includes("already") ? "An account with this email already exists." : `Could not create the account: ${created.error?.message ?? "unknown error"}` };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("user_roles").insert({ user_id: created.data.user.id, role });
  if (error) {
    await admin.auth.admin.deleteUser(created.data.user.id); // do not leave an account without a role
    return { ok: false, message: `The role could not be saved, so the account was not created: ${error.message}` };
  }
  revalidatePath("/users");
  return { ok: true, message: `Account created for ${full_name}. Give them this email and the temporary password. They will be asked to choose their own password the first time they sign in.` };
}
<<<<<<< HEAD

export async function updateProfile(_p: ActionState, form: FormData): Promise<ActionState> {
  try { await guard(); } catch (e) { return { ok: false, message: (e as Error).message }; }
  const userId = String(form.get("user_id"));
  const full_name = String(form.get("full_name") ?? "").trim();
  const job_title = String(form.get("job_title") ?? "").trim();
  if (!full_name) return { ok: false, message: "Enter a display name." };
  let admin;
  try { admin = createAdminClient(); } catch (e) { return { ok: false, message: (e as Error).message }; }
  const current = await admin.auth.admin.getUserById(userId);
  if (current.error || !current.data.user) return { ok: false, message: "User not found." };
  const { error } = await admin.auth.admin.updateUserById(userId, { user_metadata: { ...current.data.user.user_metadata, full_name, job_title } });
  if (error) return { ok: false, message: error.message };
  revalidatePath("/users");
  return { ok: true, message: "Name updated." };
}
=======
>>>>>>> d328ae022601ce40b31a090d1ad3ceff9f517666
