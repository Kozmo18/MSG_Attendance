import type { AppRole } from "@/lib/auth";

export type NavItem = { label: string; href: string; icon: string; roles: readonly AppRole[] };

export const navigation: readonly NavItem[] = [
  { label: "Overview", href: "/dashboard", icon: "gauge", roles: ["system_admin", "hr_admin", "supervisor", "gatekeeper"] },
  { label: "HR dashboard", href: "/hr", icon: "users", roles: ["system_admin", "hr_admin"] },
  { label: "PDF reports", href: "/reports/pdf", icon: "users", roles: ["system_admin", "hr_admin"] },
  { label: "My team", href: "/supervisor", icon: "users", roles: ["system_admin", "hr_admin", "supervisor"] },
  { label: "Scan station", href: "/scan", icon: "scan", roles: ["system_admin", "gatekeeper"] },
  { label: "Attendance", href: "/attendance", icon: "clipboard", roles: ["system_admin", "hr_admin", "supervisor"] },
  { label: "Corrections", href: "/corrections", icon: "edit", roles: ["system_admin", "hr_admin", "supervisor"] },
  { label: "Employees", href: "/employees", icon: "users", roles: ["system_admin", "hr_admin", "supervisor"] },
  { label: "Leave", href: "/leave", icon: "calendar", roles: ["system_admin", "hr_admin", "supervisor"] },
  { label: "Reports", href: "/reports", icon: "chart", roles: ["system_admin", "hr_admin", "supervisor"] },
  { label: "Users & roles", href: "/users", icon: "shield", roles: ["system_admin"] },
  { label: "System", href: "/settings", icon: "settings", roles: ["system_admin"] },
];

export function canVisit(role: AppRole, href: string) {
  const item = navigation.find((entry) => entry.href === href);
  return !!item && item.roles.includes(role);
}
