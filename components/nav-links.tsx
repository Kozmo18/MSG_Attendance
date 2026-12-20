"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, CalendarDays, ClipboardList, FilePenLine, Gauge, ScanLine, Settings, ShieldCheck, Users } from "lucide-react";
import type { NavItem } from "@/lib/navigation";

const icons = { gauge: Gauge, scan: ScanLine, clipboard: ClipboardList, users: Users, calendar: CalendarDays, chart: BarChart3, settings: Settings, shield: ShieldCheck, edit: FilePenLine } as const;

export function NavLinks({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  return (
    <nav className="grid grid-cols-2 gap-1 md:grid-cols-1" aria-label="Main">
      {items.map((item) => {
        const Icon = icons[item.icon as keyof typeof icons] ?? ClipboardList;
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined}
            className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${active ? "bg-blue-700 text-white" : "text-slate-600 hover:bg-slate-100"}`}>
            <Icon size={17} />{item.label}
          </Link>
        );
      })}
    </nav>
  );
}
