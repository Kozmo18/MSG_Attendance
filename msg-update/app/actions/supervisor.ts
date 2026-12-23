"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { isValidDate } from "@/lib/time";
import type { ActionState } from "@/lib/types";

const KINDS = ["expected_late", "expected_absence", "excuse_late"];
const CLOSED = "Not saved. The deadline has passed, or this employee is not in your team.";

export async function setNightShift(_prev: ActionState, form: FormData): Promise<ActionState> {
  const { role } = await requireUser();
  if (role === "gatekeeper") return { ok: false, message: "Not allowed." };
  const work_date = String(form.get("work_date") ?? "");
  const employee_code = String(form.get("employee_code") ?? "");
  if (!isValidDate(work_date) || !employee_code) return { ok: false, message: "Choose an employee and a date." };
  const supabase = await createClient();

  if (form.get("remove")) {
    // A blocked delete returns no error, so check that a row was removed.
    const { data, error } = await supabase.from("night_shift_assignments").delete().match({ work_date, employee_code }).select("employee_code");
    if (error || !data?.length) return { ok: false, message: error?.message ?? CLOSED };
  } else {
    const { error } = await supabase.from("night_shift_assignments").insert({ work_date, employee_code });
    if (error) return { ok: false, message: error.code === "23505" ? "Already on the night list." : error.code === "42501" ? CLOSED : error.message };
  }
  revalidatePath("/supervisor");
  return { ok: true, message: form.get("remove") ? "Removed from the night list." : "Added to the night list." };
}

export async function addException(_prev: ActionState, form: FormData): Promise<ActionState> {
  const { role } = await requireUser();
  if (role === "gatekeeper") return { ok: false, message: "Not allowed." };
  const work_date = String(form.get("work_date") ?? "");
  const employee_code = String(form.get("employee_code") ?? "");
  const kind = String(form.get("kind") ?? "");
  const reason = String(form.get("reason") ?? "").trim();
  const expected_time = String(form.get("expected_time") ?? "") || null;
  if (!isValidDate(work_date) || !employee_code || !KINDS.includes(kind)) return { ok: false, message: "Choose an employee and a request type." };
  if (!reason) return { ok: false, message: "A reason is required." };
  if (kind === "expected_late" && !expected_time) return { ok: false, message: "Enter the expected arrival time." };

  const supabase = await createClient();
  const { error } = await supabase.from("attendance_exceptions").insert({ work_date, employee_code, kind, expected_time, reason });
  if (error) return { ok: false, message: error.code === "23505" ? "This request was already sent." : error.code === "42501" ? CLOSED : error.message };
  revalidatePath("/supervisor");
  return { ok: true, message: "Request saved." };
}
