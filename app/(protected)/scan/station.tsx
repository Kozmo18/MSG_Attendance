"use client";
import { T, useT } from "@/components/lang";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, Camera, CheckCircle2, CloudOff, RefreshCw, X } from "lucide-react";
import { QrScanner } from "@/components/qr-scanner";
import { toCode } from "@/lib/code";
import { createClient } from "@/lib/supabase/client";
import { queue, type QueuedScan } from "@/lib/queue";
import { AMBIGUOUS_FROM_HOURS, fmtDateTime, fmtTime, isStale, STALE_HOURS } from "@/lib/time";
import { btnCls, btnGhost, Card, Empty, inputCls } from "@/components/ui";

type Kind = "employee" | "visitor" | "contractor";
type Result = { tone: "ok" | "queued" | "error"; title: string; detail: string };
type Ask = { code: string; name: string; since: string; hours: number };
type Inside = { code: string; kind: string; name: string; role_or_institution: string; since: string };

const KINDS: { id: Kind; label: string }[] = [
  { id: "employee", label: "Employee" },
  { id: "visitor", label: "Visitor" },
  { id: "contractor", label: "Contractor" },
];

function isTransient(message: string, status?: number) {
  return (typeof navigator !== "undefined" && !navigator.onLine) || (status ?? 0) >= 500 || /fetch|network|timeout|failed to|load failed|aborted/i.test(message);
}

export function ScanStation({ canClose }: { canClose: boolean }) {
  const t = useT();
  const supabase = useMemo(() => createClient(), []);
  const [kind, setKind] = useState<Kind>("employee");
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [org, setOrg] = useState("");
  const [deactivate, setDeactivate] = useState(false);
  const [device, setDevice] = useState("Gate 1");
  const [last, setLast] = useState<Result | null>(null);
  const [recent, setRecent] = useState<{ at: string; text: string; tone: Result["tone"] }[]>([]);
  const [pending, setPending] = useState(0);
  const [failed, setFailed] = useState<QueuedScan[]>([]);
  const [online, setOnline] = useState(true);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [inside, setInside] = useState<Inside[]>([]);
  const [ask, setAsk] = useState<Ask | null>(null);
  const [camera, setCamera] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const flushing = useRef(false);

  const refreshQueue = useCallback(async () => {
    const all = await queue.all();
    setPending(all.filter((i) => i.state === "pending").length);
    setFailed(all.filter((i) => i.state === "failed"));
  }, []);

  const loadInside = useCallback(async () => {
    const { data } = await supabase.from("inside_now").select("code,kind,name,role_or_institution,since").order("since", { ascending: false });
    if (data) setInside(data as Inside[]);
  }, [supabase]);

  const note = useCallback((tone: Result["tone"], text: string) => {
    setRecent((r) => [{ at: new Date().toISOString(), text, tone }, ...r].slice(0, 12));
  }, []);

  // The database decides IN or OUT (app.record_gate_scan): previous scan IN -> OUT, otherwise IN.
  // Scans are sent in order, so offline scans of the same card alternate correctly when they sync.
  const flush = useCallback(async () => {
    if (flushing.current) return;
    flushing.current = true;
    try {
      const items = (await queue.all()).filter((i) => i.state === "pending").sort((a, b) => a.seq! - b.seq!);
      for (const item of items) {
        let res;
        try {
          const args = {
            p_code: item.code, p_kind: item.kind, p_client_id: item.client_id,
            p_name: item.name, p_role_or_institution: item.role_or_institution, p_device: item.device,
            p_scanned_at: item.scanned_at, p_deactivate_card: item.deactivate,
          };
          res = item.direction
            ? await supabase.rpc("gate_scan", { ...args, p_scan_type: item.direction })   // gate chose the direction
            : await supabase.rpc("gate_scan_auto", args);                                 // database decides
        } catch {
          break; // network failure: keep this scan and the ones after it, preserving order
        }
        if (res.error) {
          if (/jwt|not authenticated|authentication required/i.test(res.error.message) || res.status === 401) { setSessionExpired(true); break; }
          if (isTransient(res.error.message, res.status)) break;
          await queue.put({ ...item, state: "failed", error: res.error.message });
          setLast({ tone: "error", title: `${item.code} was not recorded`, detail: res.error.message });
          note("error", `${item.code}: ${res.error.message}`);
          continue;
        }
        const row = Array.isArray(res.data) ? res.data[0] : res.data;
        await queue.remove(item.seq!);
        setSessionExpired(false);
        setLast({ tone: "ok", title: `${row?.type ?? "?"} · ${row?.name ?? item.code}`, detail: `${row?.role_or_institution || item.kind} · ${fmtTime(row?.scanned_at ?? item.scanned_at)}${row?.replayed ? " · already recorded" : ""}` });
        note("ok", `${row?.type ?? "?"} ${row?.name ?? item.code}`);
      }
    } finally {
      flushing.current = false;
      await refreshQueue();
      loadInside();
    }
  }, [supabase, refreshQueue, loadInside, note]);

  useEffect(() => {
    setDevice(localStorage.getItem("gate-device") ?? "Gate 1");
    setOnline(navigator.onLine);
    const up = () => { setOnline(true); flush(); };
    const down = () => setOnline(false);
    window.addEventListener("online", up);
    window.addEventListener("offline", down);
    refreshQueue().then(flush);
    loadInside();
    const t = setInterval(() => { flush(); loadInside(); }, 15000);
    return () => { window.removeEventListener("online", up); window.removeEventListener("offline", down); clearInterval(t); };
  }, [flush, refreshQueue, loadInside]);

  async function enqueue(clean: string, direction?: "IN" | "OUT") {
    const item: QueuedScan = {
      client_id: crypto.randomUUID(), code: clean, kind, direction,
      name: kind !== "employee" && name.trim() ? name.trim() : null,
      role_or_institution: kind !== "employee" && org.trim() ? org.trim() : null,
      device, scanned_at: new Date().toISOString(), deactivate: kind === "contractor" && deactivate, state: "pending",
    };
    await queue.add(item);          // durable first
    setCode(""); setName(""); setOrg(""); setDeactivate(false);
    inputRef.current?.focus();
    await refreshQueue();
    if (!navigator.onLine) { setLast({ tone: "queued", title: `${clean} saved`, detail: "Offline. Stored on this device; IN or OUT is decided when it syncs, in order." }); return; }
    await flush();
    inputRef.current?.focus();
  }

  /** Employees only. IN within 14 h: the database toggles to OUT. 14 to 30 h: ask. Over 30 h: the old IN was forgotten, so this is a new IN. */
  async function checkSession(clean: string): Promise<{ action: "auto" | "in" } | { action: "ask"; ask: Ask }> {
    if ((await queue.all()).some((i) => i.code === clean && i.state === "pending")) return { action: "auto" };
    const { data, error } = await supabase.from("scans").select("type,scanned_at").eq("code", clean).eq("kind", "employee").order("scanned_at", { ascending: false }).limit(1);
    const lastScan = error ? null : data?.[0];
    if (!lastScan || lastScan.type !== "IN") return { action: "auto" };
    const hours = (Date.now() - new Date(lastScan.scanned_at).getTime()) / 3_600_000;
    if (hours <= AMBIGUOUS_FROM_HOURS) return { action: "auto" };
    if (hours > STALE_HOURS) return { action: "in" };
    const { data: emp } = await supabase.from("employees").select("name").eq("code", clean).maybeSingle();
    return { action: "ask", ask: { code: clean, name: emp?.name ?? clean, since: lastScan.scanned_at, hours } };
  }

  async function handleCode(clean: string) {
    if (!clean) return;
    if (kind === "employee" && navigator.onLine) {
      const check = await checkSession(clean);
      if (check.action === "ask") { setAsk(check.ask); setCode(""); return; }
      return enqueue(clean, check.action === "in" ? "IN" : undefined);
    }
    return enqueue(clean);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    await handleCode(toCode(code));
  }

  // The camera callback must always see the current card type and form fields.
  const handleRef = useRef(handleCode);
  handleRef.current = handleCode;

  // System Admin: close a forgotten sign-out by recording an OUT at a chosen time on the day of the IN.
  async function closeSession(r: Inside, localDateTime: string): Promise<string | null> {
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(localDateTime)) return "Enter the date and time they left.";
    const at = `${localDateTime}:00+02:00`;
    if (new Date(at) <= new Date(r.since)) return "The OUT time must be after the IN time.";
    if (new Date(at) > new Date()) return "The OUT time cannot be in the future.";
    const { error } = await supabase.rpc("gate_scan", {
      p_code: r.code, p_kind: r.kind, p_scan_type: "OUT", p_client_id: crypto.randomUUID(),
      p_name: null, p_role_or_institution: null, p_device: `${device} (correction)`, p_scanned_at: at, p_deactivate_card: false,
    });
    if (error) return error.message;
    note("ok", `OUT ${r.name} (corrected)`);
    loadInside();
    return null;
  }

  const showDetails = kind !== "employee";
  const tone = { ok: "border-emerald-300 bg-emerald-50 text-emerald-900", queued: "border-amber-300 bg-amber-50 text-amber-900", error: "border-red-300 bg-red-50 text-red-900" };
  const onSite = inside.filter((r) => !isStale(r.since));
  const forgot = inside.filter((r) => isStale(r.since));

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="space-y-4">
        {(!online || pending > 0) && (
          <div role="status" className="flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-4 py-2.5 text-sm text-amber-900">
            <CloudOff size={16} />{online ? "Sending" : "Offline."} {pending} scan{pending === 1 ? "" : "s"} waiting on this device.
            {online && <button onClick={flush} className="ms-auto inline-flex items-center gap-1 font-semibold underline"><RefreshCw size={14} /><T>Retry now</T></button>}
          </div>
        )}
        {sessionExpired && <p role="alert" className="rounded-lg bg-red-50 px-4 py-2.5 text-sm text-red-800"><T>Your session expired. Scans stay saved on this device.</T> <a className="font-semibold underline" href="/login"><T>Sign in again</T></a> to send them.</p>}

        <Card className="p-5">
          <div className="flex gap-1 rounded-lg bg-slate-100 p-1" role="group" aria-label="Card type">
            {KINDS.map((k) => (
              <button key={k.id} type="button" aria-pressed={kind === k.id} onClick={() => { setKind(k.id); inputRef.current?.focus(); }}
                className={`flex-1 rounded-md px-3 py-2 text-sm font-medium ${kind === k.id ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"}`}><T>{k.label}</T></button>
            ))}
          </div>
          <form onSubmit={submit} className="mt-4 space-y-3">
            <label htmlFor="scan-code" className="block text-sm font-medium text-slate-700">{kind === "employee" ? "Employee code" : "Card code"}</label>
            <input id="scan-code" ref={inputRef} autoFocus autoComplete="off" autoCapitalize="characters" value={code} onChange={(e) => setCode(e.target.value)}
              className={`${inputCls} num py-4 text-2xl tracking-wide`} placeholder={kind === "employee" ? "E001" : kind === "visitor" ? "VIS-001" : "CON-001"} dir="ltr" />
            {showDetails && (
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-xs font-medium text-slate-600"><T>Name</T><input value={name} onChange={(e) => setName(e.target.value)} dir="auto" className={inputCls} placeholder="Only for a new check-in" /></label>
                <label className="text-xs font-medium text-slate-600"><T>Company or organization</T><input value={org} onChange={(e) => setOrg(e.target.value)} dir="auto" className={inputCls} /></label>
              </div>
            )}
            {kind === "contractor" && (
              <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={deactivate} onChange={(e) => setDeactivate(e.target.checked)} />If this scan is a checkout: final checkout, deactivate the card</label>
            )}
            <div className="grid grid-cols-2 gap-2">
              <button className={`${btnCls} py-3`}><T>Scan</T></button>
              <button type="button" onClick={() => setCamera((c) => !c)} aria-pressed={camera} className={`${btnGhost} py-3`}><Camera size={16} />{camera ? "Close camera" : "Scan QR with camera"}</button>
            </div>
          </form>
          {camera && <QrScanner onScan={(text) => handleRef.current(toCode(text))} onClose={() => setCamera(false)} />}
          <p className="mt-3 text-xs text-slate-500">IN or OUT is decided automatically: if the last record for this card was IN, this scan is OUT; otherwise IN.</p>
        </Card>

        {ask && (
          <div role="alertdialog" aria-label="Choose IN or OUT" className="rounded-xl border-2 border-amber-400 bg-amber-50 p-4">
            <p className="text-lg font-bold text-amber-950" dir="auto">{ask.name} <span className="num text-sm font-normal text-amber-800">{ask.code}</span></p>
            <p className="mt-1 text-sm text-amber-900">Last record: IN {fmtDateTime(ask.since)} ({Math.round(ask.hours)} hours ago). What is this scan?</p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <button className="rounded-lg bg-slate-800 px-4 py-3 text-sm font-semibold text-white" onClick={() => { const a = ask; setAsk(null); enqueue(a.code, "OUT"); }}><T>OUT: finishing a long or double shift</T></button>
              <button className="rounded-lg bg-emerald-700 px-4 py-3 text-sm font-semibold text-white" onClick={() => { const a = ask; setAsk(null); enqueue(a.code, "IN"); }}><T>IN: new shift, forgot to sign out</T></button>
            </div>
            <button className="mt-2 text-xs text-amber-900 underline" onClick={() => { setAsk(null); inputRef.current?.focus(); }}><T>Cancel, do not record</T></button>
          </div>
        )}

        {last && (
          <div role="status" aria-live="polite" className={`flex items-start gap-3 rounded-xl border-2 p-4 ${tone[last.tone]}`}>
            {last.tone === "ok" ? <CheckCircle2 size={26} /> : last.tone === "queued" ? <CloudOff size={26} /> : <AlertTriangle size={26} />}
            <div><p className="text-lg font-bold" dir="auto">{last.title}</p><p className="text-sm">{last.detail}</p></div>
          </div>
        )}

        {failed.length > 0 && (
          <Card title={`${t("Not recorded")} (${failed.length})`}>
            <ul className="divide-y divide-slate-100">
              {failed.map((f) => (
                <li key={f.seq} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                  <span><span className="num font-semibold">{f.code}</span> <span className="text-slate-500">at {fmtTime(f.scanned_at)}</span><br /><span className="text-red-700">{f.error}</span></span>
                  <button className={btnGhost} onClick={async () => { await queue.remove(f.seq!); refreshQueue(); }} aria-label={`Dismiss ${f.code}`}><X size={14} /><T>Dismiss</T></button>
                </li>
              ))}
            </ul>
          </Card>
        )}
        <label className="flex items-center gap-2 text-xs text-slate-500"><T>Device name</T>
          <input value={device} onChange={(e) => { setDevice(e.target.value); localStorage.setItem("gate-device", e.target.value); }} className="w-32 rounded border border-slate-300 px-2 py-1 text-xs" /></label>
      </div>

      <div className="space-y-4">
        <Card title={`${t("On site now")} (${onSite.length})`}>
          {onSite.length === 0 ? <Empty><T>Nobody is checked in.</T></Empty> : (
            <ul className="max-h-80 divide-y divide-slate-100 overflow-y-auto">
              {onSite.map((r) => (
                <li key={`${r.kind}-${r.code}`} className="flex items-center justify-between px-5 py-2 text-sm">
                  <span dir="auto" className="font-medium text-slate-800">{r.name}<span className="ml-2 text-xs text-slate-400">{r.kind}</span></span>
                  <span className="num text-slate-500">{fmtTime(r.since)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {forgot.length > 0 && (
          <Card title={`${t("No sign-out recorded")} (${forgot.length})`}>
            <p className="px-5 pt-3 text-xs text-slate-500">IN more than {STALE_HOURS} hours ago with no OUT. Enter when they left so their day is calculated correctly.{canClose ? "" : " Ask the System Admin to close them."}</p>
            <ul className="divide-y divide-slate-100">
              {forgot.map((r) => <ForgotRow key={`${r.kind}-${r.code}`} r={r} canClose={canClose} onClose={closeSession} />)}
            </ul>
          </Card>
        )}

        <Card title={t("This session")}>
          {recent.length === 0 ? <Empty><T>No scans yet.</T></Empty> : (
            <ul className="divide-y divide-slate-100">
              {recent.map((r, i) => (
                <li key={i} className="flex justify-between px-5 py-2 text-sm"><span dir="auto" className={r.tone === "error" ? "text-red-700" : "text-slate-700"}>{r.text}</span><span className="num text-slate-400">{fmtTime(r.at)}</span></li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}

function ForgotRow({ r, canClose, onClose }: { r: Inside; canClose: boolean; onClose: (r: Inside, localDateTime: string) => Promise<string | null> }) {
  // Suggest IN + 12 hours (a normal shift), in Khartoum local time.
  const suggested = new Intl.DateTimeFormat("sv-SE", { timeZone: "Africa/Khartoum", dateStyle: "short", timeStyle: "short" }).format(new Date(new Date(r.since).getTime() + 12 * 3_600_000)).replace(" ", "T");
  const [when, setWhen] = useState(suggested);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <li className="px-5 py-3 text-sm">
      <div className="flex items-center justify-between gap-2">
        <span dir="auto" className="font-medium text-slate-800">{r.name}<span className="ml-2 text-xs text-slate-400">{r.code}</span></span>
        <span className="num text-xs text-slate-500">IN {fmtDateTime(r.since)}</span>
      </div>
      {canClose && (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} aria-label={`Date and time ${r.name} left`} className="rounded-lg border border-slate-300 px-2 py-1.5 text-sm" />
          <button disabled={busy} className={btnGhost} onClick={async () => { setBusy(true); setErr(await onClose(r, when)); setBusy(false); }}><T>Record OUT</T></button>
        </div>
      )}
      {err && <p role="alert" className="mt-1 text-xs text-red-700">{err}</p>}
    </li>
  );
}
