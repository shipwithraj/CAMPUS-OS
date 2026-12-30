"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import {
  Award, Bell, Building2, Calendar, Check, Compass, GraduationCap, Home, LogOut, Menu, Plus, Settings, Shield, Sparkles, Ticket, Trophy, User, Users, X,
} from "lucide-react";
import { useAuth, useLive, useLiveEvent, useToast } from "@/components/providers";
import { cx, Spinner } from "@/components/ui/kit";
import { canAccess, HOME, NAV } from "@/lib/nav";

const ICONS: Record<string, typeof Home> = {
  home: Home, compass: Compass, ticket: Ticket, check: Check, award: Award, trophy: Trophy, bell: Bell, shield: Shield, user: User, settings: Settings,
  calendar: Calendar, plus: Plus, sparkles: Sparkles, users: Users, building: Building2,
};

function isActive(path: string, href: string, all: string[]) {
  if (path === href) return true;
  if (!path.startsWith(`${href}/`)) return false;
  return !all.some((h) => h !== href && h.startsWith(href) && (path === h || path.startsWith(`${h}/`)));
}

export function Brand({ subtitle }: { subtitle?: string }) {
  return (
    <Link href="/" className="flex items-center gap-2.5">
      <div className="grid size-9 place-items-center rounded-xl bg-gradient-to-br from-brand-600 to-brand-800 text-white shadow-sm"><GraduationCap className="size-5" /></div>
      <div className="leading-tight">
        <p className="font-semibold text-slate-900">CampusOS</p>
        {subtitle && <p className="text-[11px] text-slate-500 capitalize">{subtitle}</p>}
      </div>
    </Link>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { user, club, ready, unread, setUnread, logout } = useAuth();
  const { connected } = useLive();
  const toast = useToast();
  const path = usePathname();
  const router = useRouter();
  const [drawer, setDrawer] = useState(false);

  useEffect(() => {
    if (!ready) return;
    if (!user) router.replace(`/login?next=${encodeURIComponent(path)}`);
    else if (!canAccess(path, user.role)) router.replace(HOME[user.role]);
  }, [ready, user, path, router]);
  useEffect(() => setDrawer(false), [path]);

  useLiveEvent(["notification"], (m) => {
    setUnread((n) => n + 1);
    toast("info", String(m.data.title ?? "Notification"), String(m.data.message ?? ""));
  });

  if (!ready || !user || !canAccess(path, user.role))
    return <div className="grid min-h-screen place-items-center"><Spinner /></div>;

  const items = NAV[user.role];
  const hrefs = items.map((i) => i.href);
  const nav = (
    <nav className="flex flex-col gap-0.5">
      {items.map((item) => {
        const Icon = ICONS[item.icon] ?? Home;
        const active = isActive(path, item.href, hrefs);
        return (
          <Link key={item.href} href={item.href} className={cx("flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition", active ? "bg-brand-700 text-white shadow-sm" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900")}>
            <Icon className="size-[18px]" />
            <span className="flex-1">{item.label}</span>
            {item.href === "/notifications" && unread > 0 && <span className={cx("tabular rounded-full px-1.5 text-[11px] font-bold", active ? "bg-white text-brand-800" : "bg-red-500 text-white")}>{unread}</span>}
          </Link>
        );
      })}
    </nav>
  );
  const signOut = async () => {
    await logout();
    router.replace("/login");
  };
  const subtitle = user.role === "club" ? club?.name ?? "Organizer" : user.role === "admin" ? "Super Admin" : "Student";
  const bottom = items.slice(0, 4);

  return (
    <div className="min-h-screen md:pl-64">
      <aside className="no-print fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-slate-200 bg-white p-4 md:flex">
        <div className="mb-6 px-1"><Brand subtitle={subtitle} /></div>
        <div className="flex-1 overflow-y-auto">{nav}</div>
        <button onClick={signOut} className="mt-4 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-red-50 hover:text-red-700"><LogOut className="size-[18px]" />Logout</button>
      </aside>

      {drawer && (
        <div className="no-print fixed inset-0 z-50 md:hidden" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-slate-900/40" onClick={() => setDrawer(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-72 animate-fade-in flex-col bg-white p-4 shadow-xl">
            <div className="mb-6 flex items-center justify-between"><Brand subtitle={subtitle} /><button onClick={() => setDrawer(false)} aria-label="Close menu" className="rounded-lg p-1.5 hover:bg-slate-100"><X className="size-5" /></button></div>
            <div className="flex-1 overflow-y-auto">{nav}</div>
            <button onClick={signOut} className="mt-4 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-red-700 hover:bg-red-50"><LogOut className="size-[18px]" />Logout</button>
          </aside>
        </div>
      )}

      <header className="no-print sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-slate-200 bg-white/90 px-4 backdrop-blur md:px-8">
        <button className="rounded-lg p-2 hover:bg-slate-100 md:hidden" onClick={() => setDrawer(true)} aria-label="Open menu"><Menu className="size-5" /></button>
        <div className="min-w-0 flex-1">
          <p className="text-xs text-slate-500">Welcome back</p>
          <p className="truncate font-semibold text-slate-900">{user.name}</p>
        </div>
        <span className={cx("hidden items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium sm:flex", connected ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500")} title="Real-time connection">
          <span className={cx("size-2 rounded-full", connected ? "animate-pulse bg-emerald-500" : "bg-slate-400")} />{connected ? "Live" : "Offline"}
        </span>
        {user.role === "student" && <span className="tabular hidden rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 sm:inline">⭐ {user.points} pts</span>}
        <Link href="/notifications" className="relative rounded-xl p-2 text-slate-600 transition hover:bg-slate-100" aria-label={`Notifications (${unread} unread)`}>
          <Bell className="size-5" />
          {unread > 0 && <span className="tabular absolute -top-0.5 -right-0.5 grid min-w-5 place-items-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white ring-2 ring-white">{unread > 99 ? "99+" : unread}</span>}
        </Link>
        <Link href={user.role === "student" ? "/profile" : "/settings"} className="grid size-9 place-items-center rounded-full bg-brand-100 text-sm font-semibold text-brand-800" aria-label="Account">
          {user.name.split(" ").map((p) => p[0]).slice(0, 2).join("")}
        </Link>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 pb-24 md:px-8 md:py-8 md:pb-8">{children}</main>

      <nav className="no-print fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-slate-200 bg-white md:hidden">
        {bottom.map((item) => {
          const Icon = ICONS[item.icon] ?? Home;
          const active = isActive(path, item.href, hrefs);
          return (
            <Link key={item.href} href={item.href} className={cx("flex flex-col items-center gap-0.5 py-2 text-[10px] font-medium", active ? "text-brand-700" : "text-slate-500")}>
              <Icon className="size-5" />{item.label.split(" ")[0]}
            </Link>
          );
        })}
        <button onClick={() => setDrawer(true)} className="flex flex-col items-center gap-0.5 py-2 text-[10px] font-medium text-slate-500"><Menu className="size-5" />More</button>
      </nav>
    </div>
  );
}
