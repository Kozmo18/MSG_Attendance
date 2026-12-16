"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { isValidDate, khartoumTimestamp } from "@/lib/time";
import type { ActionState } from "@/lib/types";

export async function correctAttendance(_prev: ActionState, form: FormData): Promise<ActionState> {
  const { role } = await requireUser();
  if (!["system_admin", "hr_admin"].includes(role)) return { ok: false, message: "Only HR or System Admin can correct attendance." };

  const code = String(form.get("code") ?? "");
  const date = String(form.get("date") ?? "");
  const field = String(form.get("field") ?? "");
  const reason = String(form.get("reason") ?? "").trim();
  if (!isValidDate(date)) return { ok: false, message: "Invalid date." };
  if (!reason) return { ok: false, message: "A reason is required." };

  let value = String(form.get("value") ?? "").trim();
  if (field === "first_in" || field === "last_out") {
    if (!/^\d{2}:\d{2}$/.test(value)) return { ok: false, message: "Enter a time (HH:MM)." };
    value = khartoumTimestamp(date, value); // explicit +02:00 offset, as the database requires
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("hr_correct_attendance", {
    p_employee_code: code, p_work_date: date, p_field_name: field, p_new_value: value, p_reason: reason,
  });
  if (error) return { ok: false, message: error.message };
  revalidatePath("/attendance");
  return { ok: true, message: "Correction saved and logged." };
}
