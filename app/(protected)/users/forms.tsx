"use client";

import { useActionState, useState } from "react";
<<<<<<< HEAD
import { assignTeam, changeRole, createUser, inviteUser, newLink, removeTeam, setUserActive, updateProfile } from "@/app/actions/admin";
=======
import { assignTeam, changeRole, createUser, inviteUser, newLink, removeTeam, setUserActive } from "@/app/actions/admin";
>>>>>>> d328ae022601ce40b31a090d1ad3ceff9f517666
import { FormMessage, SubmitButton } from "@/components/form-bits";
import { btnGhost, Card, inputCls } from "@/components/ui";
import type { ActionState } from "@/lib/types";

const ROLE_LABEL: Record<string, string> = { system_admin: "System Admin", hr_admin: "HR", supervisor: "Supervisor", gatekeeper: "Gatekeeper", none: "No role" };

function LinkBox({ state }: { state: ActionState }) {
  if (!state) return null;
  return (
    <div className="space-y-2">
      <FormMessage state={state} />
      {state.link && (
        <div className="flex gap-2">
          <input readOnly value={state.link} dir="ltr" onFocus={(e) => e.currentTarget.select()} className={`${inputCls} text-xs`} aria-label="One-time link" />
          <button type="button" className={btnGhost} onClick={() => navigator.clipboard.writeText(state.link!)}>Copy</button>
        </div>
      )}
    </div>
  );
}

function randomPassword() {
  const chars = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(10));
  return Array.from(bytes, (b) => chars[b % chars.length]).join("");
}

export function InviteForm() {
  const [mode, setMode] = useState<"password" | "link">("password");
  const [passState, passAction] = useActionState(createUser, null);
  const [linkState, linkAction] = useActionState(inviteUser, null);
  const [password, setPassword] = useState("");
  const roleSelect = (
    <label className="block text-xs font-medium text-slate-600">Role
      <select name="role" className={inputCls} defaultValue="hr_admin">
        <option value="hr_admin">HR Administrator</option><option value="supervisor">Supervisor</option><option value="gatekeeper">Gatekeeper (gate account)</option>
      </select></label>
  );
  return (
    <Card title="Add a user" className="h-fit">
      <div className="flex gap-1 border-b border-slate-100 p-3">
        {([["password", "Temporary password"], ["link", "One-time link"]] as const).map(([m, label]) => (
          <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)} className={`flex-1 rounded-md px-3 py-2 text-xs font-medium ${mode === m ? "bg-blue-700 text-white" : "bg-slate-100 text-slate-600"}`}>{label}</button>
        ))}
      </div>
      {mode === "password" ? (
        <form action={passAction} className="space-y-3 p-5">
          <label className="block text-xs font-medium text-slate-600">Full name<input name="full_name" required dir="auto" className={inputCls} /></label>
          <label className="block text-xs font-medium text-slate-600">Job title<input name="job_title" dir="auto" className={inputCls} placeholder="e.g. HR Officer, Gate 1" /></label>
          <label className="block text-xs font-medium text-slate-600">Email (used to sign in)<input name="email" type="email" required dir="ltr" className={inputCls} placeholder="name@company.com" /></label>
          {roleSelect}
          <label className="block text-xs font-medium text-slate-600">Temporary password
            <div className="flex gap-2"><input name="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} dir="ltr" className={`${inputCls} font-mono`} />
              <button type="button" className={btnGhost} onClick={() => setPassword(randomPassword())}>Generate</button></div></label>
          <FormMessage state={passState} />
          <SubmitButton>Create account</SubmitButton>
          <p className="text-xs text-slate-500">They must choose their own password on first sign-in. Send the email and temporary password privately.</p>
        </form>
      ) : (
        <form action={linkAction} className="space-y-3 p-5">
          <label className="block text-xs font-medium text-slate-600">Email<input name="email" type="email" required dir="ltr" className={inputCls} placeholder="name@company.com" /></label>
          {roleSelect}
          <LinkBox state={linkState} />
          <SubmitButton>Create invite link</SubmitButton>
          <p className="text-xs text-slate-500">The link signs the person in once and opens account setup. It expires, usually after one hour.</p>
        </form>
      )}
    </Card>
  );
}

type U = { id: string; email: string; name: string; title: string; role: string; status: string; teams: { id: number; name: string }[] };

export function UserRow({ user, teams, lastSeen }: { user: U; teams: { id: number; name: string }[]; lastSeen: string }) {
  const [roleState, roleAction] = useActionState(changeRole, null);
  const [activeState, activeAction] = useActionState(setUserActive, null);
  const [linkState, linkAction] = useActionState(newLink, null);
  const [teamState, teamAction] = useActionState(assignTeam, null);
<<<<<<< HEAD
  const [profileState, profileAction] = useActionState(updateProfile, null);
=======
>>>>>>> d328ae022601ce40b31a090d1ad3ceff9f517666
  const locked = user.role === "system_admin";
  const tone = user.status === "Active" ? "text-emerald-700" : user.status === "Invited" ? "text-amber-700" : "text-red-700";

  return (
    <li className="space-y-3 px-5 py-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-slate-800" dir="auto">{user.name || <span className="font-normal text-slate-400">Name not set yet</span>}{user.title && <span className="ml-2 text-xs font-normal text-slate-500">{user.title}</span>}</p>
          <p className="text-xs text-slate-500" dir="ltr">{user.email}</p>
        </div>
        <div className="text-right text-xs"><p className={`font-semibold ${tone}`}>{user.status}</p><p className="text-slate-400">Last sign-in: {lastSeen}</p></div>
      </div>

<<<<<<< HEAD
      <details className="text-xs">
        <summary className="cursor-pointer text-blue-700 hover:underline">Edit display name</summary>
        <form action={profileAction} className="mt-2 flex flex-wrap items-center gap-2">
          <input type="hidden" name="user_id" value={user.id} />
          <input name="full_name" required defaultValue={user.name} dir="auto" placeholder="Display name" aria-label="Display name" className={`${inputCls} max-w-52`} />
          <input name="job_title" defaultValue={user.title} dir="auto" placeholder="Job title" aria-label="Job title" className={`${inputCls} max-w-44`} />
          <SubmitButton className={btnGhost}>Save name</SubmitButton>
        </form>
        <div className="mt-1"><FormMessage state={profileState} /></div>
      </details>

=======
>>>>>>> d328ae022601ce40b31a090d1ad3ceff9f517666
      {locked ? <p className="text-xs text-slate-500">System Administrator: managed outside this page.</p> : (
        <div className="flex flex-wrap items-center gap-2">
          <form action={roleAction} className="flex items-center gap-1">
            <input type="hidden" name="user_id" value={user.id} />
            <select name="role" defaultValue={user.role === "none" ? "hr_admin" : user.role} aria-label={`Role for ${user.email}`} className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs">
              {["hr_admin", "supervisor", "gatekeeper"].map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
            </select>
            <SubmitButton className={btnGhost}>Save role</SubmitButton>
          </form>
          <form action={activeAction}>
            <input type="hidden" name="user_id" value={user.id} />
            <input type="hidden" name="active" value={String(user.status === "Disabled")} />
            <SubmitButton className={btnGhost}>{user.status === "Disabled" ? "Enable" : "Disable"}</SubmitButton>
          </form>
          <form action={linkAction}>
            <input type="hidden" name="email" value={user.email} />
            <input type="hidden" name="kind" value={user.status === "Invited" ? "invite" : "recovery"} />
            <SubmitButton className={btnGhost}>{user.status === "Invited" ? "New setup link" : "Password reset link"}</SubmitButton>
          </form>
        </div>
      )}

      {user.role === "supervisor" && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-slate-500">Teams:</span>
          {user.teams.length === 0 && <span className="text-amber-700">none assigned (cannot see any team yet)</span>}
          {user.teams.map((t) => (
            <form key={t.id} action={removeTeam} className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1">
              <input type="hidden" name="id" value={t.id} />{t.name}<button aria-label={`Remove ${t.name}`} className="text-slate-400 hover:text-red-600">×</button>
            </form>
          ))}
          <form action={teamAction} className="inline-flex items-center gap-1">
            <input type="hidden" name="user_id" value={user.id} />
            <select name="team_id" defaultValue="" aria-label="Add team" className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs"><option value="" disabled>Add team…</option>{teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
            <SubmitButton className={btnGhost}>Add</SubmitButton>
          </form>
        </div>
      )}
      <FormMessage state={roleState} /><FormMessage state={activeState} /><FormMessage state={teamState} /><LinkBox state={linkState} />
    </li>
  );
}
