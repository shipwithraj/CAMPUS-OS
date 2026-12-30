"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, Building2, Calendar, CheckCircle2, Clock, MapPin, Settings2, Users } from "lucide-react";
import { useAuth, useLiveEvent, useToast } from "@/components/providers";
import { EventBanner } from "@/components/domain/EventBanner";
import { QRCard } from "@/components/domain/QRCard";
import { Button, Card, Chip, Countdown, ErrorState, ProgressBar, Skeleton, StatusChip } from "@/components/ui/kit";
import { useApi } from "@/hooks/useApi";
import { api, ApiError, fmtDate, fmtTime } from "@/lib/client";

type Detail = {
  id: number; title: string; description: string; category: string; type: string; venue: string; startAt: string; endAt: string; deadline: string; capacity: number;
  rules: string; schedule: { time: string; title: string }[]; banner: string | null; certificateEnabled: boolean; status: string;
  club: { id: number; name: string; coordinator: string }; registered: number; attended: number; health: string; isPast: boolean; fill: number;
  myRegistration: { id: number; code: string; status: string; passToken: string } | null; canManage: boolean;
};

export default function EventDetail() {
  const { id } = useParams<{ id: string }>();
  const { user, refresh } = useAuth();
  const toast = useToast();
  const { data, error, loading, reload, setData } = useApi<Detail>(`/api/events/${id}`);
  const [busy, setBusy] = useState(false);
  const [pulse, setPulse] = useState(false);

  useLiveEvent(["registration:new", "attendance:new"], (m) => {
    if (Number(m.data.eventId) !== Number(id)) return;
    setData((d) => (d ? { ...d, registered: Number(m.data.registered ?? d.registered), attended: Number(m.data.attended ?? d.attended) } : d));
    setPulse(true);
    setTimeout(() => setPulse(false), 900);
  });

  if (error) return <ErrorState message={error.message} onRetry={() => reload()} />;
  if (loading || !data) return <div className="space-y-4"><Skeleton className="h-56 rounded-2xl" /><div className="grid gap-4 lg:grid-cols-3"><Skeleton className="h-80 rounded-2xl lg:col-span-2" /><Skeleton className="h-80 rounded-2xl" /></div></div>;

  const left = Math.max(0, data.capacity - data.registered);
  const closed = new Date(data.deadline).getTime() < Date.now() || data.status !== "published";
  const full = left === 0;
  const register = async () => {
    setBusy(true);
    try {
      await api(`/api/events/${data.id}/register`, { method: "POST", body: {} });
      toast("success", "Registration confirmed", "Your QR pass is ready below. +10 points");
      await Promise.all([reload(true), refresh()]);
    } catch (e) {
      toast("error", "Could not register", e instanceof ApiError ? e.message : undefined);
      void reload(true);
    } finally {
      setBusy(false);
    }
  };
  const reg = data.myRegistration;
  let cta;
  if (user?.role !== "student") cta = data.canManage ? <Button href={`/club/events/${data.id}`} icon={<Settings2 className="size-4" />} className="w-full">Manage event</Button> : null;
  else if (reg) cta = <Button variant="secondary" disabled className="w-full" icon={<CheckCircle2 className="size-4" />}>{reg.status === "attended" ? "Attended ✓" : "Registered ✓"}</Button>;
  else if (data.isPast || closed) cta = <Button variant="outline" disabled className="w-full">Registration closed</Button>;
  else if (full) cta = <Button variant="outline" disabled className="w-full">Event full</Button>;
  else cta = <Button size="lg" loading={busy} onClick={register} className="w-full">Register now</Button>;

  return (
    <div className="space-y-6">
      <Link href={user?.role === "student" ? "/student/discover" : user?.role === "club" ? "/club/events" : "/admin/events"} className="inline-flex items-center gap-1 text-sm font-medium text-slate-500 hover:text-brand-700"><ArrowLeft className="size-4" />Back to events</Link>
      <div className="card overflow-hidden">
        <EventBanner banner={data.banner} category={data.category} title={data.title} className="h-44 sm:h-56" large />
        <div className="flex flex-col gap-3 p-5 sm:p-6">
          <div className="flex flex-wrap gap-1.5"><Chip tone="brand">{data.category}</Chip><Chip>{data.type}</Chip><StatusChip health={data.health} />{data.certificateEnabled && <Chip tone="amber">🎓 Certificate</Chip>}</div>
          <h1 className="text-2xl font-semibold sm:text-[32px]">{data.title}</h1>
          <div className="grid gap-2 text-sm text-slate-600 sm:grid-cols-2 lg:grid-cols-4">
            <p className="flex items-center gap-2"><Calendar className="size-4 text-brand-700" />{fmtDate(data.startAt)}</p>
            <p className="flex items-center gap-2"><Clock className="size-4 text-brand-700" />{fmtTime(data.startAt)} – {fmtTime(data.endAt)}</p>
            <p className="flex items-center gap-2"><MapPin className="size-4 text-brand-700" />{data.venue}</p>
            <p className="flex items-center gap-2"><Building2 className="size-4 text-brand-700" />{data.club.name}</p>
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {reg && reg.status !== "attended" && !data.isPast && <QRCard token={reg.passToken} code={reg.code} title={data.title} startAt={data.startAt} venue={data.venue} holder={user?.name} />}
          {reg?.status === "attended" && <Card className="flex items-center gap-3 border-emerald-200 bg-emerald-50/60 p-4"><CheckCircle2 className="size-6 text-emerald-600" /><div><p className="font-semibold">Attendance verified</p><p className="text-sm text-slate-600">{data.certificateEnabled ? <>Your certificate is in <Link href="/student/certificates" className="font-medium text-brand-700 underline">Certificates</Link>.</> : "Thanks for joining!"}</p></div></Card>}
          <Card className="p-5 sm:p-6"><h2 className="mb-2 font-semibold">About this event</h2><p className="text-sm leading-relaxed whitespace-pre-line text-slate-700">{data.description}</p></Card>
          {data.schedule.length > 0 && (
            <Card className="p-5 sm:p-6">
              <h2 className="mb-3 font-semibold">Schedule</h2>
              <ol className="relative space-y-4 border-l-2 border-brand-100 pl-5">
                {data.schedule.map((s, i) => <li key={i} className="relative"><span className="absolute top-1 -left-[27px] size-3 rounded-full border-2 border-white bg-brand-600" /><p className="tabular text-xs font-semibold text-brand-700">{s.time}</p><p className="text-sm text-slate-800">{s.title}</p></li>)}
              </ol>
            </Card>
          )}
          {data.rules && <Card className="p-5 sm:p-6"><h2 className="mb-2 font-semibold">Rules & guidelines</h2><ul className="list-disc space-y-1 pl-5 text-sm text-slate-700">{data.rules.split("\n").filter(Boolean).map((r, i) => <li key={i}>{r}</li>)}</ul></Card>}
        </div>
        <div className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <Card className="space-y-4 p-5">
            <div className="flex items-center justify-between"><h2 className="font-semibold">Registration</h2>{!data.isPast && <Countdown to={data.deadline} />}</div>
            <div className={pulse ? "scale-[1.01] transition" : "transition"}>
              <div className="mb-2 flex items-end justify-between">
                <p className="tabular text-3xl font-semibold">{data.registered}<span className="text-base font-normal text-slate-400">/{data.capacity}</span></p>
                <p className="flex items-center gap-1 text-sm text-slate-500"><Users className="size-4" />participants</p>
              </div>
              <ProgressBar value={data.registered} max={data.capacity} showLabel />
              <p className="tabular mt-2 text-sm text-slate-600">{data.isPast ? `${data.attended} attended` : full ? "No seats remaining" : `${left} seats remaining`}</p>
            </div>
            {cta}
            <p className="text-xs text-slate-500">Deadline: {fmtDate(data.deadline)}, {fmtTime(data.deadline)}</p>
          </Card>
          <Card className="p-5 text-sm"><p className="font-semibold">Organizer</p><p className="mt-1 text-slate-700">{data.club.name}</p><p className="text-slate-500">Coordinator: {data.club.coordinator}</p></Card>
        </div>
      </div>
    </div>
  );
}
