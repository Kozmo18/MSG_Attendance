import { getT } from "@/lib/i18n-server";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageTitle } from "@/components/page-title";
import { btnGhost, Card, Empty, inputCls, QueryError } from "@/components/ui";
import { fmtDate, fmtTime, isValidDate, khartoumTimestamp, todayKhartoum } from "@/lib/time";
import { ExceptionForm, NightToggle } from "./forms";

const LABEL: Record<string, string> = { expected_late: "Will arrive late", expected_absence: "Will be absent", excuse_late: "Late excused" };

export default async function SupervisorPage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const { user, role } = await requireUser();
  if (role === "gatekeeper") return <p className="rounded-lg bg-red-50 p-4 text-sm text-red-700">You do not have access to this page.</p>;
  const q = (await searchParams).date;
  const date = isValidDate(q) ? q : todayKhartoum();
  const supabase = await createClient();
  const t = await getT();

  const [emps, night, exceptions, daily, mine] = await Promise.all([
    supabase.from("employees").select("code,name").eq("active", true).order("code"),
    supabase.from("night_shift_assignments").select("employee_code").eq("work_date", date),
    supabase.from("attendance_exceptions").select("id,employee_code,kind,expected_time,reason").eq("work_date", date).order("id"),
    supabase.from("attendance_daily").select("employee_code,first_in").eq("work_date", date),
    role === "supervisor" ? supabase.from("team_supervisors").select("team_id").eq("user_id", user.id).eq("active", true) : Promise.resolve({ data: [] as { team_id: number }[], error: null }),
  ]);

  let team = emps.data ?? [];
  if (role === "supervisor") {
    const ids = (mine.data ?? []).map((t) => t.team_id);
    const members = await supabase.from("team_members").select("employee_code").in("team_id", ids.length ? ids : [-1]).is("assigned_until", null);
    const codes = new Set((members.data ?? []).map((m) => m.employee_code));
    team = team.filter((e) => codes.has(e.code));
  }
  const error = emps.error ?? night.error ?? exceptions.error ?? daily.error ?? mine.error;
  const onNight = new Set((night.data ?? []).map((n) => n.employee_code));
  const firstIn = new Map((daily.data ?? []).map((d) => [d.employee_code, d.first_in as string | null]));
  const names = new Map(team.map((e) => [e.code, e.name]));

  // The database enforces these deadlines; this only reflects them on screen.
  const isSupervisor = role === "supervisor";
  const passed = (time: string) => Date.now() >= Date.parse(khartoumTimestamp(date, time));
  const nightListClosed = isSupervisor && passed("08:00");
  const open = team.filter((e) => !isSupervisor || !passed(onNight.has(e.code) ? "20:00" : "08:00"));
  const isLate = (code: string) => {
    const at = firstIn.get(code);
    // 15 minutes of grace: 07:15:00 is on time.
    return !!at && Date.parse(at) > Date.parse(khartoumTimestamp(date, onNight.has(code) ? "19:15" : "07:15"));
  };

  return (
    <>
      <PageTitle title={t("My team")} description={`${fmtDate(date)}. ${t("Night list closes 08:00. Requests close 08:00 (day) and 20:00 (night).")}`}>
        <form className="flex gap-2">
          <input type="date" name="date" defaultValue={date} aria-label="Date" className={inputCls} />
          <button type="submit" className={btnGhost}>{t("Show")}</button>
        </form>
      </PageTitle>
      {error && <QueryError message={error.message} />}

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <Card title={`${t("Team")} (${team.length}), ${onNight.size} ${t("on night")}`}>
            {team.length === 0 ? <Empty>{t("No employees in your team.")}</Empty> : (
              <ul className="divide-y divide-slate-100">
                {team.map((e) => (
                  <li key={e.code} className="flex items-center justify-between gap-3 px-5 py-3">
                    <div className="min-w-0">
                      <p dir="auto" className="truncate text-sm font-medium text-slate-800">{e.name}</p>
                      <p className="num text-xs text-slate-500">
                        {e.code}, {t(onNight.has(e.code) ? "night" : "day")}, {firstIn.get(e.code) ? `${t("in")} ${fmtTime(firstIn.get(e.code))}` : t("not in")}
                        {isLate(e.code) && <span className="ml-2 font-semibold text-amber-700">{t("Late")}</span>}
                      </p>
                    </div>
                    <NightToggle date={date} code={e.code} onList={onNight.has(e.code)} disabled={nightListClosed} />
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card title={t("Requests for this date")}>
            {(exceptions.data ?? []).length === 0 ? <Empty>{t("No requests.")}</Empty> : (
              <ul className="divide-y divide-slate-100">
                {(exceptions.data ?? []).map((x) => (
                  <li key={x.id} className="px-5 py-3 text-sm text-slate-700">
                    <span dir="auto" className="font-medium">{names.get(x.employee_code) ?? x.employee_code}</span>: {t(LABEL[x.kind])}{x.expected_time ? ` (${x.expected_time.slice(0, 5)})` : ""}
                    <p className="text-slate-500">{x.reason}</p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
        {open.length > 0 ? <ExceptionForm date={date} options={open} /> : <Card title={t("Send a request")} className="h-fit"><Empty>{t("The deadline for this date has passed.")}</Empty></Card>}
      </div>
    </>
  );
}
