"use client";
import { useT } from "@/components/lang";

import { useActionState, useState } from "react";
import { addException, setNightShift } from "@/app/actions/supervisor";
import { FormMessage, SubmitButton } from "@/components/form-bits";
import { btnGhost, Card, inputCls } from "@/components/ui";

export function NightToggle({ date, code, onList, disabled }: { date: string; code: string; onList: boolean; disabled: boolean }) {
  const [state, action] = useActionState(setNightShift, null);
  const t = useT();
  return (
    <form action={action} className="flex flex-col items-end gap-1">
      <input type="hidden" name="work_date" value={date} />
      <input type="hidden" name="employee_code" value={code} />
      {onList && <input type="hidden" name="remove" value="1" />}
      <button type="submit" disabled={disabled} className={btnGhost}>{t(onList ? "Remove from night" : "Add to night")}</button>
      {state && !state.ok && <FormMessage state={{ ...state, message: t(state.message) }} />}
    </form>
  );
}

export function ExceptionForm({ date, options }: { date: string; options: { code: string; name: string }[] }) {
  const [state, action] = useActionState(addException, null);
  const t = useT();
  const [kind, setKind] = useState("expected_late");
  return (
    <Card title={t("Send a request")} className="h-fit">
      <form action={action} className="space-y-3 p-5">
        <input type="hidden" name="work_date" value={date} />
        <label className="block text-xs font-medium text-slate-600">{t("Employee")}
          <select name="employee_code" required defaultValue="" className={inputCls}>
            <option value="" disabled>{t("Choose…")}</option>{options.map((o) => <option key={o.code} value={o.code}>{o.name} ({o.code})</option>)}
          </select></label>
        <label className="block text-xs font-medium text-slate-600">{t("Request")}
          <select name="kind" value={kind} onChange={(e) => setKind(e.target.value)} className={inputCls}>
            <option value="expected_late">{t("Will arrive late")}</option>
            <option value="expected_absence">{t("Will be absent")}</option>
            <option value="excuse_late">{t("Excuse late arrival (count as present)")}</option>
          </select></label>
        {kind === "expected_late" && (
          <label className="block text-xs font-medium text-slate-600">{t("Expected arrival")}<input type="time" name="expected_time" required className={inputCls} /></label>
        )}
        <label className="block text-xs font-medium text-slate-600">{t("Reason")}<input name="reason" required className={inputCls} /></label>
        <FormMessage state={state && { ...state, message: t(state.message) }} />
        <SubmitButton>{t("Save request")}</SubmitButton>
      </form>
    </Card>
  );
}
