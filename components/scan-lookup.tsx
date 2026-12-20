"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ScanLine } from "lucide-react";
import { toCode } from "@/lib/code";

export function ScanLookup() {
  const router = useRouter();
  const [value, setValue] = useState("");
  const buffer = useRef({ text: "", last: 0 });

  // Keyboard-wedge scanners type fast and end with Enter. When no field has focus, catch that burst
  // anywhere in the app and open the employee's profile.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const el = e.target as HTMLElement | null;
      if (el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const now = Date.now();
      if (now - buffer.current.last > 100) buffer.current.text = "";
      buffer.current.last = now;
      if (e.key === "Enter") {
        const code = toCode(buffer.current.text);
        buffer.current.text = "";
        if (code.length >= 2) router.push(`/employees/${encodeURIComponent(code)}`);
      } else if (e.key.length === 1) buffer.current.text += e.key;
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router]);

  return (
    <form onSubmit={(e) => { e.preventDefault(); const c = toCode(value); if (c) { router.push(`/employees/${encodeURIComponent(c)}`); setValue(""); } }} className="relative" role="search">
      <ScanLine size={16} className="pointer-events-none absolute left-3 top-2.5 text-slate-400" />
      <input value={value} onChange={(e) => setValue(e.target.value)} dir="ltr" autoComplete="off" aria-label="Find employee by card or code"
        placeholder="Scan card or type code" className="w-44 rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100 sm:w-56" />
    </form>
  );
}
