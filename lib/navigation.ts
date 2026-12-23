import type { AppRole } from "@/lib/auth";

export type NavItem = { section: string; label: string; href: string; icon: string; roles: readonly AppRole[] };

const ALL: readonly AppRole[] = ["system_admin", "hr_admin", "supervisor", "gatekeeper"];
const STAFF: readonly AppRole[] = ["system_admin", "hr_admin", "supervisor"];
const HR: readonly AppRole[] = ["system_admin", "hr_admin"];

// The side menu shows one entry per section; the pages in a section appear as tabs.
export const navigation: readonly NavItem[] = [
  { section: "Home", label: "Overview", href: "/dashboard", icon: "gauge", roles: ALL },
  { section: "Home", label: "HR dashboard", href: "/hr", icon: "gauge", roles: HR },
  { section: "Scan station", label: "Scan station", href: "/scan", icon: "scan", roles: ["system_admin", "gatekeeper"] },
  { section: "Attendance", label: "Daily", href: "/attendance", icon: "clipboard", roles: STAFF },
  { section: "Attendance", label: "My team", href: "/supervisor", icon: "clipboard", roles: STAFF },
  { section: "Attendance", label: "Corrections", href: "/corrections", icon: "clipboard", roles: STAFF },
  { section: "Employees", label: "Employees", href: "/employees", icon: "users", roles: STAFF },
  { section: "Leave", label: "Requests", href: "/leave", icon: "calendar", roles: STAFF },
  { section: "Leave", label: "Holidays, policy and balances", href: "/leave/manage", icon: "calendar", roles: HR },
  { section: "Reports", label: "Summary", href: "/reports", icon: "chart", roles: STAFF },
  { section: "Reports", label: "Overtime", href: "/reports/overtime", icon: "chart", roles: STAFF },
  { section: "Reports", label: "PDF", href: "/reports/pdf", icon: "chart", roles: HR },
  { section: "Settings", label: "Users and roles", href: "/users", icon: "settings", roles: ["system_admin"] },
  { section: "Settings", label: "System", href: "/settings", icon: "settings", roles: ["system_admin"] },
];

/** The page a path belongs to: the longest matching href, so /reports/pdf is not also /reports. */
export function currentPage(items: readonly NavItem[], pathname: string) {
  return items.filter((i) => pathname === i.href || pathname.startsWith(`${i.href}/`)).sort((a, b) => b.href.length - a.href.length)[0];
}

export function canVisit(role: AppRole, href: string) {
  const item = navigation.find((entry) => entry.href === href);
  return !!item && item.roles.includes(role);
}
