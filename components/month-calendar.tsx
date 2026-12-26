import Link from "next/link";
import { addDays, fmtTime, isFriday, monthLabel, shiftMonth, todayKhartoum } from "@/lib/time";
import { Card } from "@/components/ui";

type Day = { work_date: string; attendance_status: string; first_in: string | null };
const STYLE: Record<string, [string, string]> = {
  present: ["Present", "bg-emerald-100 text-emerald-800"], late: ["Late", "bg-amber-100 text-amber-900"],
  absent: ["Absent", "bg-red-100 text-red-800"], incomplete: ["Incomplete", "bg-orange-100 text-orange-900"],
  holiday: ["Annual leave", "bg-violet-100 text-violet-800"], sick_leave: ["Sick", "bg-sky-100 text-sky-800"],
  official: ["Holiday", "bg-slate-200 text-slate-700"],
};

export function MonthCalendar({ code, month, first, last, days, late, holidays }: {
  code: string; month: string; first: string; last: string; days: Day[]; late: string[]; holidays: string[];
}) {
  const byDate = new Map(days.map((d) => [d.work_date, d]));
  const dates: string[] = [];
  for (let d = first; d <= last; d = addDays(d, 1)) dates.push(d);
  const blanks = (new Date(`${first}T00:00:00Z`).getUTCDay() + 1) % 7; // the week starts on Saturday
  const today = todayKhartoum();
  const href = (n: number) => `/employees/${code}?m=${shiftMonth(month, n)}`;

  return (
    <Card title={`Attendance calendar, ${monthLabel(month)} (${first} to ${last})`} className="mt-6"
      action={<span className="flex gap-3 text-sm text-blue-700"><Link href={href(-1)}>‹ Previous</Link><Link href={href(1)}>Next ›</Link></span>}>
      <div className="grid grid-cols-7 gap-1 p-3 text-center text-xs">
        {["Sat", "Sun", "Mon", "Tue", "Wed", "Thu", "Fri"].map((d) => <div key={d} className="py-1 font-semibold text-slate-500">{d}</div>)}
        {Array.from({ length: blanks }, (_, i) => <div key={`b${i}`} />)}
        {dates.map((d) => {
          const r = byDate.get(d);
          const key = late.includes(d) ? "late" : r && r.attendance_status in STYLE ? r.attendance_status : holidays.includes(d) ? "official" : "";
          const [label, cls] = STYLE[key] ?? [isFriday(d) ? "Rest" : "", "bg-slate-50 text-slate-400"];
          return (
            <div key={d} className={`min-h-16 rounded-lg p-1 ${cls} ${d === today ? "ring-2 ring-blue-600" : ""}`}>
              <p className="num font-semibold">{Number(d.slice(8))}</p>
              <p className="break-words">{label}</p>
              {r?.first_in && <p className="num">{fmtTime(r.first_in)}</p>}
            </div>
          );
        })}
      </div>
    </Card>
  );
}
