"use client";

import { btnCls } from "@/components/ui";

export function PrintButton() {
  return <button type="button" className={btnCls} onClick={() => window.print()}>Save as PDF</button>;
}
