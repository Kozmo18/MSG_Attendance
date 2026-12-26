"use client";

import { useActionState } from "react";
import { createEmployee, reassignTeam } from "@/app/actions/employees";
import { FormMessage, SubmitButton } from "@/components/form-bits";
import { btnGhost, Card, inputCls } from "@/components/ui";

type Team = { id: number; name: string };

export function AddEmployeeForm({ teams, positions }: { teams: Team[]; positions: string[] }) {
  const [state, action] = useActionState(createEmployee, null);
  return (
    <Card title="Add employee" className="h-fit">
      <form action={action} className="space-y-3 p-5">
        <div><label htmlFor="code" className="mb-1 block text-xs font-medium text-slate-600">Employee code</label><input id="code" name="code" required className={inputCls} placeholder="E035" /></div>
        <div><label htmlFor="name" className="mb-1 block text-xs font-medium text-slate-600">Full name</label><input id="name" name="name" dir="auto" required className={inputCls} /></div>
        <div><label htmlFor="position" className="mb-1 block text-xs font-medium text-slate-600">Position</label>
          <input id="position" name="position" list="positions" required dir="auto" autoComplete="off" className={inputCls} placeholder="Type or choose a position" />
          <datalist id="positions">{positions.map((p) => <option key={p} value={p} />)}</datalist></div>
        <div><label htmlFor="team_id" className="mb-1 block text-xs font-medium text-slate-600">Team</label>
          <select id="team_id" name="team_id" className={inputCls} defaultValue={teams[0]?.id}><option value="">No team</option>{teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></div>
        <FormMessage state={state} />
        <SubmitButton>Add employee</SubmitButton>
      </form>
    </Card>
  );
}

export function ReassignForm({ code, teams }: { code: string; teams: Team[] }) {
  const [state, action] = useActionState(reassignTeam, null);
  return (
    <form action={action} className="flex items-center gap-1" title={state?.message}>
      <input type="hidden" name="code" value={code} />
      <select name="team_id" aria-label={`Team for ${code}`} className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs" defaultValue="">
        <option value="" disabled>Move to…</option>{teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
      </select>
      <SubmitButton className={btnGhost}>Move</SubmitButton>
      {state && !state.ok && <span role="alert" className="text-xs text-red-700">{state.message}</span>}
    </form>
  );
}
