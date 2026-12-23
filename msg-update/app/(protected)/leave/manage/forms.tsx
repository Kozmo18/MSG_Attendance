"use client";

import { useActionState } from "react";
import { addHoliday, addPolicy, adjustLeave, updateRecord } from "@/app/actions/hr";
import { FormMessage, SubmitButton } from "@/components/form-bits";
import { inputCls } from "@/components/ui";

const label = "block text-xs font-medium text-slate-600";

export function HolidayForm() {
  const [state, action] = useActionState(addHoliday, null);
  return (
    <form action={action} className="space-y-3 p-5">
      <label className={label}>Date<input type="date" name="date" required className={inputCls} /></label>
      <label className={label}>Holiday name<input name="name" required dir="auto" className={inputCls} /></label>
      <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" name="yearly" />Repeat every year</label>
      <FormMessage state={state} />
      <SubmitButton>Add holiday</SubmitButton>
    </form>
  );
}

export function PolicyForm() {
  const [state, action] = useActionState(addPolicy, null);
  return (
    <form action={action} className="space-y-3 p-5">
      <label className={label}>Starts on<input type="date" name="effective_from" required className={inputCls} /></label>
      <label className={label}>Months of service before leave builds up<input type="number" name="min_service_months" min="0" defaultValue="12" required className={inputCls} /></label>
      <label className={label}>Days added per month<input type="number" name="monthly_days" min="0" step="0.01" defaultValue="2.5" required className={inputCls} /></label>
      <label className={label}>Maximum balance (optional)<input type="number" name="max_balance" min="0" step="0.5" className={inputCls} /></label>
      <label className={label}>Maximum carried into a new year (optional)<input type="number" name="carryover_max" min="0" step="0.5" className={inputCls} /></label>
      <FormMessage state={state} />
      <SubmitButton>Save new version</SubmitButton>
    </form>
  );
}

type Emp = { code: string; name: string; role: string; active: boolean; joining_date: string | null; employment_status: string | null };

export function RecordForm({ emp }: { emp: Emp }) {
  const [state, action] = useActionState(updateRecord, null);
  return (
    <form action={action} className="space-y-3 p-5">
      <input type="hidden" name="code" value={emp.code} />
      <label className={label}>Full name<input name="name" defaultValue={emp.name} required dir="auto" className={inputCls} /></label>
      <label className={label}>Position<input name="position" defaultValue={emp.role} className={inputCls} /></label>
      <label className={label}>Joining date<input type="date" name="joining_date" defaultValue={emp.joining_date ?? ""} className={inputCls} /></label>
      <label className={label}>Employment status
        <select name="status" defaultValue={emp.employment_status ?? (emp.active ? "active" : "inactive")} className={inputCls}>
          <option value="active">Active</option>{!emp.active && !emp.employment_status && <option value="inactive">Inactive</option>}
          <option value="suspended">Suspended</option><option value="resigned">Resigned</option>
        </select></label>
      <FormMessage state={state} />
      <SubmitButton>Save record</SubmitButton>
    </form>
  );
}

export function AdjustForm({ code }: { code: string }) {
  const [state, action] = useActionState(adjustLeave, null);
  return (
    <form action={action} className="space-y-3 p-5">
      <input type="hidden" name="code" value={code} />
      <label className={label}>Leave type<select name="type" className={inputCls}><option value="annual">Annual</option><option value="sick">Sick</option></select></label>
      <label className={label}>Days (minus to deduct)<input type="number" name="days" step="0.5" required className={inputCls} /></label>
      <label className={label}>Reason<input name="reason" required className={inputCls} /></label>
      <FormMessage state={state} />
      <SubmitButton>Adjust balance</SubmitButton>
    </form>
  );
}
