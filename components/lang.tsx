"use client";

import { createContext, useContext } from "react";
import { translate, type Lang } from "@/lib/i18n";

const LangContext = createContext<Lang>("en");

export function LangProvider({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  return <LangContext.Provider value={lang}>{children}</LangContext.Provider>;
}
export function useT() {
  const lang = useContext(LangContext);
  return (text: string) => translate(lang, text);
}
export function T({ children }: { children: string }) {
  return useT()(children);
}
export function LangSwitch() {
  const lang = useContext(LangContext);
  return (
    <button type="button" className="min-h-10 rounded-lg border border-slate-300 px-3 text-sm font-medium text-slate-700"
      onClick={() => { document.cookie = `lang=${lang === "ar" ? "en" : "ar"}; path=/; max-age=31536000; samesite=lax`; window.location.reload(); }}>
      {lang === "ar" ? "English" : "العربية"}
    </button>
  );
}
