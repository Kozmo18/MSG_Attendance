"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { isValidDate } from "@/lib/time";
import type { ActionState } from "@/lib/types";

export async function submitHolidayRequest(_prev: ActionState, form: FormData): Promise<ActionState> {
  const { role } = await requireUser();
  if (role !== "supervisor") return { ok: false, message: "Only supervisors submit holiday requests." };
  const employee_code = String(form.get("employee_code") ?? "");
  const team_id = Number(form.get("team_id"));
  const start_date = String(form.get("start_date") ?? "");
  const end_date = String(form.get("end_date") ?? "");
  const reason = String(form.get("reason") ?? "").trim();
  if (!employee_code || !team_id) return { ok: false, message: "Choose an employee." };
  if (!isValidDate(start_date) || !isValidDate(end_date) || end_date < start_date) return { ok: false, message: "Check the date range." };
  if (!reason) return { ok: false, message: "A reason is required." };
  const leave_type = form.get("leave_type") === "sick_leave" ? "sick_leave" : "holiday";

  const supabase = await createClient();
  const { error } = await supabase.from("holiday_requests").insert({ employee_code, team_id, start_date, end_date, reason, leave_type });
  if (error) return { ok: false, message: error.code === "42501" ? "Not allowed: the employee must be in your team for the whole period." : error.message };
  revalidatePath("/leave");
  return { ok: true, message: "Request submitted to HR." };
}

export async function reviewHolidayRequest(_prev: ActionState, form: FormData): Promise<ActionState> {
  const { role } = await requireUser();
  if (!["system_admin", "hr_admin"].includes(role)) return { ok: false, message: "Only HR or System Admin can review requests." };
  const id = Number(form.get("id"));
  const decision = String(form.get("decision"));
  const note = String(form.get("note") ?? "").trim() || null;
  if (!["approved", "rejected"].includes(decision)) return { ok: false, message: "Invalid decision." };

  const supabase = await createClient();
  const { error } = await supabase.rpc("hr_review_holiday_request", { p_request_id: id, p_decision: decision, p_review_note: note });
  if (error) return { ok: false, message: error.message.includes("no_overlapping") ? "This overlaps existing leave for the employee." : error.message };
  revalidatePath("/leave");
  return { ok: true, message: decision === "approved" ? "Approved. Leave recorded." : "Rejected." };
}

export async function recordSickLeave(_prev: ActionState, form: FormData): Promise<ActionState> {
  const { role } = await requireUser();
  if (!["system_admin", "hr_admin"].includes(role)) return { ok: false, message: "Only HR or System Admin can record sick leave." };
  const employee_code = String(form.get("employee_code") ?? "");
  const start_date = String(form.get("start_date") ?? "");
  const end_date = String(form.get("end_date") ?? "");
  const reason = String(form.get("reason") ?? "").trim() || null;
  if (!employee_code) return { ok: false, message: "Choose an employee." };
  if (!isValidDate(start_date) || !isValidDate(end_date) || end_date < start_date) return { ok: false, message: "Check the date range." };

  const supabase = await createClient();
  const { error } = await supabase.from("employee_leaves").insert({ employee_code, leave_type: "sick_leave", start_date, end_date, reason });
  if (error) return { ok: false, message: error.message.includes("no_overlapping") ? "This overlaps existing leave for the employee." : error.message };
  revalidatePath("/leave");
  revalidatePath("/attendance");
  return { ok: true, message: "Sick leave recorded." };
}

export async function recordAnnualLeave(_prev: ActionState, form: FormData): Promise<ActionState> {
  const { role } = await requireUser();
  if (!["system_admin", "hr_admin"].includes(role)) return { ok: false, message: "Only HR or System Admin can record annual leave." };
  const employee_code = String(form.get("employee_code") ?? "");
  const start_date = String(form.get("start_date") ?? "");
  const end_date = String(form.get("end_date") ?? "");
  const reason = String(form.get("reason") ?? "").trim() || "Annual leave recorded by HR";
  if (!employee_code) return { ok: false, message: "Choose an employee." };
  if (!isValidDate(start_date) || !isValidDate(end_date) || end_date < start_date) return { ok: false, message: "Check the date range." };

  const supabase = await createClient();
  const tm = await supabase.from("team_members").select("team_id").eq("employee_code", employee_code).is("assigned_until", null).maybeSingle();
  if (!tm.data) return { ok: false, message: "This employee has no team. Assign a team first." };

  // Same path as a supervisor request, approved straight away: keeps the existing request -> leave workflow and audit trail.
  const ins = await supabase.from("holiday_requests").insert({ employee_code, team_id: tm.data.team_id, start_date, end_date, reason }).select("id").single();
  if (ins.error) return { ok: false, message: ins.error.message };
  const { error } = await supabase.rpc("hr_review_holiday_request", { p_request_id: ins.data.id, p_decision: "approved", p_review_note: "Recorded by HR" });
  if (error) return { ok: false, message: (error.message.includes("no_overlapping") ? "This overlaps existing leave for the employee." : error.message) + " The request was left pending in the review queue; reject it there." };
  revalidatePath("/leave");
  revalidatePath("/attendance");
  return { ok: true, message: "Annual leave recorded." };
}

export async function cancelLeave(_prev: ActionState, form: FormData): Promise<ActionState> {
  const { role } = await requireUser();
  if (!["system_admin", "hr_admin"].includes(role)) return { ok: false, message: "Only HR or System Admin can cancel leave." };
  const id = Number(form.get("id"));
  const reason = String(form.get("reason") ?? "").trim();
  if (!id) return { ok: false, message: "Leave record not found." };
  if (!reason) return { ok: false, message: "A reason is required." };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("hr_cancel_leave", { p_leave_id: id, p_reason: reason });
  if (error) return { ok: false, message: error.message };
  revalidatePath("/leave");
  revalidatePath("/attendance");
  return { ok: true, message: `Leave cancelled. ${data ?? 0} daily record${data === 1 ? "" : "s"} removed.` };
}
