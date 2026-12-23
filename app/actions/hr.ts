"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { isValidDate } from "@/lib/time";
import type { ActionState } from "@/lib/types";

const HR = ["system_admin", "hr_admin"];
const DENIED = { ok: false, message: "Only HR or System Admin can do this." };
const text = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

export async function addHoliday(_prev: ActionState, form: FormData): Promise<ActionState> {
  if (!HR.includes((await requireUser()).role)) return DENIED;
  const date = text(form, "date");
  const name = text(form, "name");
  if (!isValidDate(date) || !name) return { ok: false, message: "Enter a date and a name." };

  // "Every year" adds the same day and month for 10 years. 29 February only exists in leap years.
  const years = form.get("yearly") ? 10 : 1;
  const rows = Array.from({ length: years }, (_, i) => `${Number(date.slice(0, 4)) + i}${date.slice(4)}`)
    .filter((d) => new Date(`${d}T00:00:00Z`).toISOString().startsWith(d))
    .map((holiday_date) => ({ holiday_date, name }));

  const supabase = await createClient();
  const { error } = await supabase.from("official_holidays").upsert(rows, { onConflict: "holiday_date", ignoreDuplicates: true });
  if (error) return { ok: false, message: error.message };
  revalidatePath("/leave/manage");
  return { ok: true, message: years > 1 ? `${name} added for the next ${years} years.` : `${name} added.` };
}

export async function removeHoliday(form: FormData): Promise<void> {
  if (!HR.includes((await requireUser()).role)) return;
  const supabase = await createClient();
  await supabase.from("official_holidays").delete().eq("holiday_date", text(form, "date"));
  revalidatePath("/leave/manage");
}

export async function addPolicy(_prev: ActionState, form: FormData): Promise<ActionState> {
  if (!HR.includes((await requireUser()).role)) return DENIED;
  const effective_from = text(form, "effective_from");
  const num = (k: string) => (text(form, k) === "" ? null : Number(text(form, k)));
  const monthly_days = num("monthly_days");
  const min_service_months = num("min_service_months");
  if (!isValidDate(effective_from) || monthly_days === null || min_service_months === null) return { ok: false, message: "Fill in the date, waiting months and days per month." };

  const supabase = await createClient();
  const { error } = await supabase.from("leave_policies").insert({
    name: "Standard annual", leave_type: "annual", effective_from, monthly_days, min_service_months,
    annual_days: monthly_days * 12, max_balance: num("max_balance"), carryover_max: num("carryover_max"),
  });
  if (error) return { ok: false, message: error.code === "23505" ? "A policy already starts on that date." : error.message };
  revalidatePath("/leave/manage");
  return { ok: true, message: "New policy version saved." };
}

export async function updateRecord(_prev: ActionState, form: FormData): Promise<ActionState> {
  if (!HR.includes((await requireUser()).role)) return DENIED;
  const code = text(form, "code");
  const name = text(form, "name");
  const status = text(form, "status");
  if (!name) return { ok: false, message: "Name is required." };

  const supabase = await createClient();
  // "active" is what the gate and the current screens use, so keep it in step with the status.
  const { error } = await supabase.from("employees").update({
    name, role: text(form, "position"), joining_date: text(form, "joining_date") || null,
    employment_status: status === "suspended" || status === "resigned" ? status : null,
    active: status === "active",
  }).eq("code", code);
  if (error) return { ok: false, message: error.message };
  revalidatePath(`/employees/${code}`);
  return { ok: true, message: "Record saved." };
}

export async function adjustLeave(_prev: ActionState, form: FormData): Promise<ActionState> {
  if (!HR.includes((await requireUser()).role)) return DENIED;
  const code = text(form, "code");
  const days = Number(text(form, "days"));
  const reason = text(form, "reason");
  if (!days || !reason) return { ok: false, message: "Enter the days (use a minus to deduct) and a reason." };

  const supabase = await createClient();
  const { error } = await supabase.rpc("hr_adjust_leave", { p_code: code, p_type: text(form, "type"), p_days: days, p_reason: reason });
  if (error) return { ok: false, message: error.message };
  revalidatePath(`/employees/${code}`);
  return { ok: true, message: "Balance adjusted." };
}
