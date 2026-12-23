"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, CalendarDays, ClipboardList, FilePenLine, Gauge, ScanLine, Settings, ShieldCheck, Users } from "lucide-react";
import { currentPage, type NavItem } from "@/lib/navigation";

const icons = { gauge: Gauge, scan: ScanLine, clipboard: ClipboardList, users: Users, calendar: CalendarDays, chart: BarChart3, settings: Settings, shield: ShieldCheck, edit: FilePenLine } as const;

export function NavLinks({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  const section = currentPage(items, pathname)?.section;
  const entries = items.filter((item, i) => items.findIndex((x) => x.section === item.section) === i);
  return (
    <nav className="grid grid-cols-2 gap-1 md:grid-cols-1" aria-label="Main">
      {entries.map((item) => {
        const Icon = icons[item.icon as keyof typeof icons] ?? ClipboardList;
        const active = item.section === section;
        return (
          <Link key={item.section} href={item.href} aria-current={active ? "page" : undefined}
            className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${active ? "bg-blue-700 text-white" : "text-slate-300 hover:bg-slate-800"}`}>
            <Icon size={17} />{item.section}
          </Link>
        );
      })}
    </nav>
  );
}

export function SectionTabs({ items }: { items: NavItem[] }) {
  const current = currentPage(items, usePathname());
  const tabs = items.filter((item) => item.section === current?.section);
  if (tabs.length < 2) return null;
  return (
    <nav className="mb-5 flex gap-1 overflow-x-auto border-b border-slate-200 print:hidden" aria-label={current.section}>
      {tabs.map((t) => (
        <Link key={t.href} href={t.href} aria-current={t.href === current.href ? "page" : undefined}
          className={`whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium ${t.href === current.href ? "border-blue-700 text-blue-700" : "border-transparent text-slate-600 hover:text-slate-900"}`}>
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
