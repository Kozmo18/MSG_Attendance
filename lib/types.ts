export type AttendanceStatus = "pending" | "present" | "absent" | "incomplete" | "sick_leave" | "holiday";

export type Employee = { code: string; name: string; role: string; active: boolean; created_at: string };

export type DailyRow = {
  id: number;
  employee_code: string;
  work_date: string;
  attendance_status: AttendanceStatus;
  first_in: string | null;
  last_out: string | null;
  standard_minutes: number;
  worked_minutes: number;
  regular_minutes: number;
  overtime_minutes: number;
  overtime_rate_multiplier: number;
  outside_minutes: number;
  outside_since: string | null;
};

export type Team = { id: number; code: string; name: string };

export type ActionState = { ok: boolean; message: string; link?: string } | null;
