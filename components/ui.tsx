import type { AttendanceStatus } from "@/lib/types";

export function Card({ title, children, className = "", action }: { title?: string; children: React.ReactNode; className?: string; action?: React.ReactNode }) {
  return (
    <section className={`rounded-2xl border border-slate-200 bg-white shadow-sm ${className}`}>
      {title && (
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
          <h2 className="text-sm font-semibold text-slate-800">{title}</h2>{action}
        </div>
      )}
      {children}
    </section>
  );
}

const statusStyle: Record<AttendanceStatus | "none" | "not_attended", string> = {
  present: "bg-emerald-50 text-emerald-700",
  absent: "bg-red-50 text-red-700",
  incomplete: "bg-amber-50 text-amber-800",
  sick_leave: "bg-sky-50 text-sky-700",
  holiday: "bg-violet-50 text-violet-700",
  pending: "bg-slate-100 text-slate-600",
  none: "bg-slate-100 text-slate-500",
  not_attended: "bg-slate-100 text-slate-600",
};
const statusLabel: Record<string, string> = {
  present: "Present", absent: "Absent", incomplete: "Incomplete", sick_leave: "Sick leave", holiday: "Holiday",
  pending: "Pending", none: "No record", not_attended: "Did not attend",
};

export function StatusBadge({ status }: { status: AttendanceStatus | "none" | "not_attended" }) {
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${statusStyle[status]}`}>{statusLabel[status]}</span>;
}

export function Stat({ label, value, hint }: { label: string; value: React.ReactNode; hint?: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <p className="text-sm text-slate-500">{label}</p>
      <p className="num mt-2 text-2xl font-semibold text-slate-900">{value}</p>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="px-5 py-8 text-center text-sm text-slate-500">{children}</p>;
}

export function Denied({ what }: { what: string }) {
  return <p className="rounded-lg bg-red-50 p-4 text-sm text-red-700">You do not have access to {what}.</p>;
}

export function QueryError({ message }: { message: string }) {
  return <p role="alert" className="rounded-lg bg-red-50 p-4 text-sm text-red-700">Could not load data: {message}</p>;
}

export const inputCls = "w-full min-h-10 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100";
export const btnCls = "inline-flex items-center justify-center gap-2 min-h-10 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60";
export const btnGhost = "inline-flex items-center justify-center gap-2 min-h-10 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60";
export const thCls = "bg-slate-50 px-4 py-2.5 text-start text-xs font-semibold text-slate-600";
export const tdCls = "px-4 py-3 text-sm text-slate-700";
