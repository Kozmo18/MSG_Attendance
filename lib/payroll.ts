import { createClient } from "@/lib/supabase/server";

/** Day of the month the payroll period starts (app_settings), 1 to 28. */
export async function payrollStartDay(): Promise<number> {
  const supabase = await createClient();
  const { data } = await supabase.from("app_settings").select("value").eq("key", "payroll_start_day").maybeSingle();
  const day = Number(data?.value);
  return Number.isInteger(day) && day >= 1 && day <= 28 ? day : 1;
}
