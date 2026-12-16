"use client";

import { useActionState, useState } from "react";
import { correctAttendance } from "@/app/actions/attendance";
import { FormMessage, SubmitButton } from "@/components/form-bits";
import { btnGhost, inputCls } from "@/components/ui";

export function CorrectionForm({ code, date, current }: { code: string; date: string; current: string }) {
  const [open, setOpen] = useState(false);
  const [field, setField] = useState("first_in");
  const [state, action] = useActionState(correctAttendance, null);

  if (!open) return <button className={btnGhost} onClick={() => setOpen(true)}>Correct</button>;
  return (
    <form action={action} className="w-64 space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
      <input type="hidden" name="code" value={code} />
      <input type="hidden" name="date" value={date} />
      <label className="block text-xs font-medium text-slate-600">Field
        <select name="field" value={field} onChange={(e) => setField(e.target.value)} className={inputCls}>
          <option value="first_in">First IN time</option><option value="last_out">Last OUT time</option><option value="attendance_status">Status</option>
        </select></label>
      {field === "attendance_status" ? (
        <label className="block text-xs font-medium text-slate-600">New status
          <select name="value" className={inputCls} defaultValue="present">
            {["present", "absent", "incomplete"].filter((s) => s !== current).map((s) => <option key={s} value={s}>{s}</option>)}
          </select></label>
      ) : (
        <label className="block text-xs font-medium text-slate-600">New time (Khartoum)
          <input type="time" name="value" required className={inputCls} /></label>
      )}
      <label className="block text-xs font-medium text-slate-600">Reason
        <input name="reason" required maxLength={1000} className={inputCls} placeholder="Why is this changing?" /></label>
      <FormMessage state={state} />
      <div className="flex gap-2"><SubmitButton>Save</SubmitButton><button type="button" className={btnGhost} onClick={() => setOpen(false)}>Close</button></div>
    </form>
  );
}
