import { cookies } from "next/headers";
import { translate, type Lang } from "@/lib/i18n";

export async function getLang(): Promise<Lang> {
  return (await cookies()).get("lang")?.value === "ar" ? "ar" : "en";
}
export async function getT() {
  const lang = await getLang();
  return (text: string) => translate(lang, text);
}
