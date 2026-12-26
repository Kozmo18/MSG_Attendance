"use client";

import { useT } from "@/components/lang";
import { btnCls } from "@/components/ui";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  const t = useT();
  return (
    <div role="alert" className="space-y-3 p-8 text-center">
      <p className="text-sm text-slate-700">{t("Something went wrong. Check the connection and try again.")}</p>
      <button type="button" className={btnCls} onClick={reset}>{t("Try again")}</button>
    </div>
  );
}
