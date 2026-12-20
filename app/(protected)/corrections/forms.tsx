"use client";

import { useActionState } from "react";
import { reviewCorrectionRequest, submitCorrectionRequest } from "@/app/actions/corrections";
import { FormMessage, SubmitButton } from "@/components/form-bits";
import { btnGhost, Card, inputCls } from "@/components/ui";

export function RequestForm({ options, defaults }: { options: { code: string; name: string }[]; defaults: { emp: string; date: string; field: string } }) {
  const [state, action] = useActionState(submitCorrectionRequest, null);
  return (
    <Card title="Request a correction" className="h-fit">
      <form action={action} className="space-y-3 p-5">
        <label className="block text-xs font-medium text-slate-600">Employee
          <select name="employee_code" required defaultValue={defaults.emp} className={inputCls}>
            <option value="" disabled>Choose…</option>{options.map((o) => <option key={o.code} value={o.code}>{o.name} ({o.code})</option>)}
          </select></label>
        <label className="block text-xs font-medium text-slate-600">Shift date (the day the shift started)
          <input type="date" name="work_date" required defaultValue={defaults.date} className={inputCls} /></label>
        <label className="block text-xs font-medium text-slate-600">What needs correcting
          <select name="field_name" defaultValue={defaults.field} className={inputCls}>
            <option value="last_out">Sign-out (missed or wrong)</option><option value="first_in">Sign-in (missed or wrong)</option>
          </select></label>
        <label className="block text-xs font-medium text-slate-600">Correct date and time
          <input type="datetime-local" name="when" required className={inputCls} /></label>
        <p className="text-xs text-slate-500">For a night shift, the sign-out is on the next calendar day. Enter its real date.</p>
        <label className="block text-xs font-medium text-slate-600">Reason<input name="reason" required maxLength={500} className={inputCls} placeholder="What happened?" /></label>
        <FormMessage state={state} />
        <SubmitButton>Send to HR</SubmitButton>
      </form>
    </Card>
  );
}

export function ReviewForm({ id }: { id: number }) {
  const [state, action] = useActionState(reviewCorrectionRequest, null);
  return (
    <form action={action} className="mt-3 flex flex-wrap items-center gap-2">
      <input type="hidden" name="id" value={id} />
      <input name="note" placeholder="Note (required to reject)" aria-label="Review note" className={`${inputCls} max-w-56`} />
      <button name="decision" value="approved" className="rounded-lg bg-emerald-700 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-800">Approve and apply</button>
      <button name="decision" value="rejected" className={btnGhost}>Reject</button>
      {state && <FormMessage state={state} />}
    </form>
  );
}
