import type { Role } from "@/db/schema";

export type NavItem = { href: string; label: string; icon: string };

/** Single source of truth for role navigation + route access. */
export const NAV: Record<Role, NavItem[]> = {
  student: [
    { href: "/student", label: "Dashboard", icon: "home" },
    { href: "/student/discover", label: "Discover", icon: "compass" },
    { href: "/student/registrations", label: "My Registrations", icon: "ticket" },
    { href: "/student/attendance", label: "Attendance", icon: "check" },
    { href: "/student/certificates", label: "Certificates", icon: "award" },
    { href: "/leaderboard", label: "Leaderboard", icon: "trophy" },
    { href: "/notifications", label: "Notifications", icon: "bell" },
    { href: "/verification", label: "Verification", icon: "shield" },
    { href: "/profile", label: "Profile", icon: "user" },
    { href: "/settings", label: "Settings", icon: "settings" },
  ],
  club: [
    { href: "/club", label: "Dashboard", icon: "home" },
    { href: "/club/events", label: "Event Manager", icon: "calendar" },
    { href: "/club/events/new", label: "Create Event", icon: "plus" },
    { href: "/club/insights", label: "AI Intelligence", icon: "sparkles" },
    { href: "/leaderboard", label: "Leaderboard", icon: "trophy" },
    { href: "/notifications", label: "Notifications", icon: "bell" },
    { href: "/settings", label: "Settings", icon: "settings" },
  ],
  admin: [
    { href: "/admin", label: "Overview", icon: "home" },
    { href: "/admin/users", label: "Users", icon: "users" },
    { href: "/admin/clubs", label: "Clubs", icon: "building" },
    { href: "/admin/events", label: "Events", icon: "calendar" },
    { href: "/admin/insights", label: "AI Insights", icon: "sparkles" },
    { href: "/admin/verifications", label: "Verifications", icon: "shield" },
    { href: "/leaderboard", label: "Leaderboard", icon: "trophy" },
    { href: "/admin/settings", label: "Settings", icon: "settings" },
  ],
};

export const HOME: Record<Role, string> = { student: "/student", club: "/club", admin: "/admin" };

const PREFIX_ROLES: [string, Role[]][] = [
  ["/student", ["student"]],
  ["/profile", ["student"]],
  ["/verification", ["student"]],
  ["/club", ["club"]],
  ["/admin", ["admin"]],
];

export function canAccess(path: string, role: Role) {
  const rule = PREFIX_ROLES.find(([p]) => path === p || path.startsWith(`${p}/`));
  return !rule || rule[1].includes(role);
}
