"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { todayKhartoum } from "@/lib/time";
import type { ActionState } from "@/lib/types";

const HR = ["system_admin", "hr_admin"];

export async function createEmployee(_prev: ActionState, form: FormData): Promise<ActionState> {
  const { role } = await requireUser();
  if (!HR.includes(role)) return { ok: false, message: "Only HR or System Admin can add employees." };

  const code = String(form.get("code") ?? "").trim().toUpperCase();
  const name = String(form.get("name") ?? "").trim();
  const position = String(form.get("position") ?? "Worker").trim();
  const teamId = Number(form.get("team_id"));
  if (!code || !name) return { ok: false, message: "Employee code and name are required." };

  const supabase = await createClient();
  const { error } = await supabase.from("employees").insert({ code, name, role: position, active: true });
  if (error) return { ok: false, message: error.code === "23505" ? `Code ${code} already exists.` : error.message };

  if (teamId) {
    const { error: tmError } = await supabase.from("team_members").insert({ team_id: teamId, employee_code: code });
    if (tmError) return { ok: false, message: `Employee added, but team assignment failed: ${tmError.message}` };
  }
  revalidatePath("/employees");
  return { ok: true, message: `${name} (${code}) added.` };
}

export async function setEmployeeActive(form: FormData): Promise<void> {
  const { role } = await requireUser();
  if (!HR.includes(role)) return;
  const code = String(form.get("code"));
  const active = form.get("active") === "true";
  const supabase = await createClient();
  await supabase.from("employees").update({ active }).eq("code", code);
  revalidatePath("/employees");
}

export async function reassignTeam(_prev: ActionState, form: FormData): Promise<ActionState> {
  const { role } = await requireUser();
  if (!HR.includes(role)) return { ok: false, message: "Not allowed." };
  const code = String(form.get("code"));
  const teamId = Number(form.get("team_id"));
  if (!teamId) return { ok: false, message: "Choose a team." };

  const supabase = await createClient();
  const today = todayKhartoum();
  // Close the open assignment first (only one open assignment per employee is allowed).
  const { error: closeError } = await supabase
    .from("team_members").update({ assigned_until: today }).eq("employee_code", code).is("assigned_until", null);
  if (closeError) return { ok: false, message: closeError.message };
  const { error } = await supabase.from("team_members").insert({ team_id: teamId, employee_code: code, assigned_from: today });
  if (error) return { ok: false, message: error.message };
  revalidatePath("/employees");
  return { ok: true, message: "Team updated." };
}
