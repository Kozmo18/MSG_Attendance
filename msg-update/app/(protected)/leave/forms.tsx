"use client";

import { useActionState, useState } from "react";
import { cancelLeave, recordAnnualLeave, recordSickLeave, reviewHolidayRequest, submitHolidayRequest } from "@/app/actions/leave";
import { FormMessage, SubmitButton } from "@/components/form-bits";
import { btnGhost, Card, inputCls } from "@/components/ui";

type Opt = { code: string; name: string; team_id?: number };

export function HolidayRequestForm({ options }: { options: Opt[] }) {
  const [state, action] = useActionState(submitHolidayRequest, null);
  const [code, setCode] = useState("");
  const team = options.find((o) => o.code === code)?.team_id ?? "";
  return (
    <Card title="Request leave" className="h-fit">
      <form action={action} className="space-y-3 p-5">
        <input type="hidden" name="team_id" value={team} />
        <label className="block text-xs font-medium text-slate-600">Employee
          <select name="employee_code" required value={code} onChange={(e) => setCode(e.target.value)} className={inputCls}>
            <option value="">Choose…</option>{options.map((o) => <option key={o.code} value={o.code}>{o.name} ({o.code})</option>)}
          </select></label>
        <label className="block text-xs font-medium text-slate-600">Leave type
          <select name="leave_type" className={inputCls}><option value="holiday">Annual leave</option><option value="sick_leave">Sick leave</option></select></label>
        <div className="grid grid-cols-2 gap-2">
          <label className="block text-xs font-medium text-slate-600">From<input type="date" name="start_date" required className={inputCls} /></label>
          <label className="block text-xs font-medium text-slate-600">To<input type="date" name="end_date" required className={inputCls} /></label>
        </div>
        <label className="block text-xs font-medium text-slate-600">Reason<input name="reason" required className={inputCls} /></label>
        <FormMessage state={state} />
        <SubmitButton>Send to HR</SubmitButton>
      </form>
    </Card>
  );
}

export function SickLeaveForm({ options }: { options: Opt[] }) {
  const [state, action] = useActionState(recordSickLeave, null);
  return (
    <Card title="Record sick leave" className="h-fit">
      <form action={action} className="space-y-3 p-5">
        <label className="block text-xs font-medium text-slate-600">Employee
          <select name="employee_code" required className={inputCls} defaultValue="">
            <option value="" disabled>Choose…</option>{options.map((o) => <option key={o.code} value={o.code}>{o.name} ({o.code})</option>)}
          </select></label>
        <div className="grid grid-cols-2 gap-2">
          <label className="block text-xs font-medium text-slate-600">From<input type="date" name="start_date" required className={inputCls} /></label>
          <label className="block text-xs font-medium text-slate-600">To<input type="date" name="end_date" required className={inputCls} /></label>
        </div>
        <label className="block text-xs font-medium text-slate-600">Note<input name="reason" className={inputCls} /></label>
        <FormMessage state={state} />
        <SubmitButton>Record sick leave</SubmitButton>
      </form>
    </Card>
  );
}

export function ReviewForm({ id }: { id: number }) {
  const [state, action] = useActionState(reviewHolidayRequest, null);
  return (
    <form action={action} className="mt-3 flex flex-wrap items-center gap-2">
      <input type="hidden" name="id" value={id} />
      <input name="note" placeholder="Note (optional)" className={`${inputCls} max-w-56`} aria-label="Review note" />
      <button name="decision" value="approved" className="rounded-lg bg-emerald-700 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-800">Approve</button>
      <button name="decision" value="rejected" className={btnGhost}>Reject</button>
      {state && <FormMessage state={state} />}
    </form>
  );
}

export function AnnualLeaveForm({ options }: { options: Opt[] }) {
  const [state, action] = useActionState(recordAnnualLeave, null);
  return (
    <Card title="Record annual leave" className="h-fit">
      <form action={action} className="space-y-3 p-5">
        <label className="block text-xs font-medium text-slate-600">Employee
          <select name="employee_code" required className={inputCls} defaultValue="">
            <option value="" disabled>Choose…</option>{options.map((o) => <option key={o.code} value={o.code}>{o.name} ({o.code})</option>)}
          </select></label>
        <div className="grid grid-cols-2 gap-2">
          <label className="block text-xs font-medium text-slate-600">From<input type="date" name="start_date" required className={inputCls} /></label>
          <label className="block text-xs font-medium text-slate-600">To<input type="date" name="end_date" required className={inputCls} /></label>
        </div>
        <label className="block text-xs font-medium text-slate-600">Note<input name="reason" className={inputCls} /></label>
        <FormMessage state={state} />
        <SubmitButton>Record annual leave</SubmitButton>
      </form>
    </Card>
  );
}

export function CancelLeaveForm({ id }: { id: number }) {
  const [state, action] = useActionState(cancelLeave, null);
  return (
    <details className="text-sm">
      <summary className="cursor-pointer text-red-700 hover:underline">Cancel</summary>
      <form action={action} className="mt-2 flex flex-wrap items-center gap-2">
        <input type="hidden" name="id" value={id} />
        <input name="reason" required placeholder="Reason" aria-label="Reason for cancelling" className={`${inputCls} max-w-48`} />
        <SubmitButton className="rounded-lg bg-red-700 px-3 py-2 text-sm font-semibold text-white hover:bg-red-800">Confirm cancel</SubmitButton>
        <FormMessage state={state} />
      </form>
    </details>
  );
}
