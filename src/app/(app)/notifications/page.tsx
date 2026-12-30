"use client";
import Link from "next/link";
import { Award, Bell, CalendarCheck, CheckCheck, Clock, ShieldCheck, Ticket } from "lucide-react";
import { useAuth, useLiveEvent, useToast } from "@/components/providers";
import { Button, cx, EmptyState, ErrorState, PageHeader, SkeletonRows } from "@/components/ui/kit";
import { useApi } from "@/hooks/useApi";
import { api, timeAgo } from "@/lib/client";

type Note = { id: number; type: string; title: string; message: string; link: string | null; read: boolean; createdAt: string };
const ICON: Record<string, typeof Bell> = { registration: Ticket, attendance: CalendarCheck, certificate: Award, reminder: Clock, deadline: Clock, verification: ShieldCheck };

export default function Notifications() {
  const { setUnread } = useAuth();
  const toast = useToast();
  const { data, error, loading, reload, setData } = useApi<{ items: Note[]; unread: number }>("/api/notifications");
  useLiveEvent(["notification"], (m) => setData((d) => (d ? { items: [m.data as unknown as Note, ...d.items], unread: d.unread + 1 } : d)));
  const markAll = async () => {
    await api("/api/notifications", { method: "PATCH", body: { all: true } });
    setData((d) => (d ? { items: d.items.map((i) => ({ ...i, read: true })), unread: 0 } : d));
    setUnread(() => 0);
    toast("success", "All caught up", "All notifications marked as read.");
  };
  const markOne = async (n: Note) => {
    if (n.read) return;
    await api("/api/notifications", { method: "PATCH", body: { id: n.id } });
    setData((d) => (d ? { items: d.items.map((i) => (i.id === n.id ? { ...i, read: true } : i)), unread: d.unread - 1 } : d));
    setUnread((x) => x - 1);
  };
  return (
    <>
      <PageHeader eyebrow="Inbox" title="Notifications" subtitle={data ? `${data.unread} unread` : undefined} actions={data && data.unread > 0 && <Button variant="outline" icon={<CheckCheck className="size-4" />} onClick={markAll}>Mark all as read</Button>} />
      {error ? <ErrorState message={error.message} onRetry={() => reload()} /> : loading || !data ? <SkeletonRows /> : data.items.length === 0 ? <EmptyState title="You're all caught up" hint="Registration confirmations, reminders and certificates will appear here." icon={<Bell className="size-6" />} /> : (
        <ul className="card divide-y divide-slate-100 overflow-hidden">
          {data.items.map((n) => {
            const Icon = ICON[n.type] ?? Bell;
            const body = (
              <div className={cx("flex items-start gap-3 px-4 py-3.5 transition hover:bg-slate-50", !n.read && "bg-brand-50/50")}>
                <div className={cx("grid size-9 shrink-0 place-items-center rounded-xl", n.read ? "bg-slate-100 text-slate-500" : "bg-brand-100 text-brand-700")}><Icon className="size-4" /></div>
                <div className="min-w-0 flex-1">
                  <p className={cx("text-sm", n.read ? "text-slate-700" : "font-semibold text-slate-900")}>{n.title}</p>
                  <p className="text-sm text-slate-600">{n.message}</p>
                  <p className="mt-0.5 text-xs text-slate-400">{timeAgo(n.createdAt)}</p>
                </div>
                {!n.read && <span className="mt-2 size-2 shrink-0 rounded-full bg-brand-600" aria-label="Unread" />}
              </div>
            );
            return <li key={n.id} onClick={() => void markOne(n)}>{n.link ? <Link href={n.link}>{body}</Link> : body}</li>;
          })}
        </ul>
      )}
    </>
  );
}
