"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { isValidDate } from "@/lib/time";
import type { ActionState } from "@/lib/types";

export async function submitCorrectionRequest(_prev: ActionState, form: FormData): Promise<ActionState> {
  const { role } = await requireUser();
  if (role !== "supervisor") return { ok: false, message: "Only supervisors send correction requests." };

  const employee_code = String(form.get("employee_code") ?? "");
  const work_date = String(form.get("work_date") ?? "");
  const field_name = String(form.get("field_name") ?? "");
  const when = String(form.get("when") ?? "");
  const reason = String(form.get("reason") ?? "").trim();
  if (!employee_code) return { ok: false, message: "Choose an employee." };
  if (!isValidDate(work_date)) return { ok: false, message: "Choose the shift date." };
  if (!["first_in", "last_out"].includes(field_name)) return { ok: false, message: "Choose sign-in or sign-out." };
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(when)) return { ok: false, message: "Enter the correct date and time." };
  if (!reason) return { ok: false, message: "A reason is required." };

  const proposed = new Date(`${when}:00+02:00`);
  if (proposed.getTime() > Date.now()) return { ok: false, message: "The time cannot be in the future." };
  const days = Math.abs(proposed.getTime() - new Date(`${work_date}T00:00:00+02:00`).getTime()) / 86_400_000;
  if (days > 3) return { ok: false, message: "The time is too far from the shift date. Check the date." };

  const supabase = await createClient();
  // Row-level security only shows team members of teams this supervisor leads.
  const tm = await supabase.from("team_members").select("team_id").eq("employee_code", employee_code).is("assigned_until", null).maybeSingle();
  if (!tm.data) return { ok: false, message: "This employee is not in one of your teams." };

  const { error } = await supabase.from("attendance_correction_requests").insert({
    employee_code, team_id: tm.data.team_id, work_date, field_name, proposed_value: proposed.toISOString(), reason,
  });
  if (error) return { ok: false, message: error.code === "42501" ? "Not allowed: the employee must be in your team on that date." : error.message };
  revalidatePath("/corrections");
  return { ok: true, message: "Sent to HR." };
}

export async function reviewCorrectionRequest(_prev: ActionState, form: FormData): Promise<ActionState> {
  const { role, user } = await requireUser();
  if (!["system_admin", "hr_admin"].includes(role)) return { ok: false, message: "Only HR or System Admin can review requests." };
  const id = Number(form.get("id"));
  const decision = String(form.get("decision"));
  const note = String(form.get("note") ?? "").trim();
  if (!["approved", "rejected"].includes(decision)) return { ok: false, message: "Invalid decision." };
  if (decision === "rejected" && !note) return { ok: false, message: "Add a note explaining the rejection." };

  const supabase = await createClient();
  const req = await supabase.from("attendance_correction_requests").select("*").eq("id", id).eq("review_status", "pending").maybeSingle();
  if (!req.data) return { ok: false, message: "This request was already reviewed." };

  if (decision === "approved") {
    // Same audited path as an HR correction: attendance_adjustments keeps old value, new value and reason.
    const { error } = await supabase.rpc("hr_correct_attendance", {
      p_employee_code: req.data.employee_code, p_work_date: req.data.work_date, p_field_name: req.data.field_name,
      p_new_value: req.data.proposed_value, p_reason: `Supervisor request #${id}: ${req.data.reason}`,
    });
    if (error) return { ok: false, message: `Could not apply the correction: ${error.message}` };
  }

  const upd = await supabase.from("attendance_correction_requests")
    .update({ review_status: decision, reviewed_by: user.id, reviewed_at: new Date().toISOString(), review_note: note || null })
    .eq("id", id).eq("review_status", "pending");
  if (upd.error) return { ok: false, message: decision === "approved" ? `The correction was applied but the request could not be marked: ${upd.error.message}` : upd.error.message };
  revalidatePath("/corrections");
  revalidatePath("/attendance");
  return { ok: true, message: decision === "approved" ? "Approved and applied." : "Rejected." };
}
