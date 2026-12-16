"use client";

import { Download } from "lucide-react";
import { btnGhost } from "@/components/ui";

function cell(v: string | number) {
  const s = String(v ?? "");
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function CsvButton({ filename, header, rows }: { filename: string; header: string[]; rows: (string | number)[][] }) {
  function download() {
    const csv = [header, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
    // BOM so Excel opens Arabic names correctly.
    const blob = new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = filename; a.click();
    URL.revokeObjectURL(url);
  }
  return <button type="button" onClick={download} className={btnGhost}><Download size={15} />Export CSV</button>;
}
