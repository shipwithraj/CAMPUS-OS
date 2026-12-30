"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, Camera, CameraOff, CheckCircle2, Download, ExternalLink, Pencil, ScanLine, XCircle, AlertTriangle } from "lucide-react";
import { useLiveEvent, useToast } from "@/components/providers";
import { InsightList } from "@/components/domain/Insights";
import { Button, Card, Chip, cx, ErrorState, PageHeader, ProgressBar, Skeleton, StatCard, StatusChip, Tabs } from "@/components/ui/kit";
import { DataTable } from "@/components/ui/DataTable";
import { useApi } from "@/hooks/useApi";
import { api, ApiError, fmtDateTime, fmtTime, timeAgo } from "@/lib/client";
import type { EventStat, Insight } from "@/lib/types";

type Reg = { id: number; code: string; status: string; volunteer: boolean; registeredAt: string; attendedAt: string | null; name: string; email: string; rollNo: string | null; department: string | null; semester: number | null; certificateId: string | null };
type RegData = { event: { id: number; title: string; capacity: number; startAt: string; venue: string; category: string }; items: Reg[]; registered: number; attended: number };
type ScanResult = { kind: "success" | "duplicate" | "invalid" | "forbidden"; title: string; detail: string; at: number };
type Tab = "overview" | "registrations" | "scan" | "attendance" | "intelligence";

type Detector = { detect: (v: HTMLVideoElement) => Promise<{ rawValue: string }[]> };

function Scanner({ eventId, onScanned }: { eventId: number; onScanned: () => void }) {
  const toast = useToast();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<ScanResult[]>([]);
  const [camera, setCamera] = useState(false);
  const [cameraSupported, setCameraSupported] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const lastRef = useRef<{ v: string; t: number }>({ v: "", t: 0 });
  useEffect(() => setCameraSupported(typeof window !== "undefined" && "BarcodeDetector" in window && !!navigator.mediaDevices), []);

  const submit = useCallback(
    async (value: string) => {
      if (!value.trim()) return;
      setBusy(true);
      try {
        const res = await api<{ student: { name: string; rollNo: string | null }; pointsAwarded: number; certificateId: string | null }>("/api/attendance/scan", { body: { code: value.trim(), eventId } });
        setResults((r) => [{ kind: "success" as const, title: `✓ ${res.student.name} checked in`, detail: `${res.student.rollNo ?? ""} · +${res.pointsAwarded} pts${res.certificateId ? ` · ${res.certificateId}` : ""}`, at: Date.now() }, ...r].slice(0, 8));
        toast("success", `${res.student.name} checked in`, `+${res.pointsAwarded} points awarded`);
        setCode("");
        onScanned();
      } catch (e) {
        const err = e instanceof ApiError ? e : new ApiError(0, "Scan failed");
        const kind = err.status === 409 ? "duplicate" : err.status === 403 ? "forbidden" : "invalid";
        setResults((r) => [{ kind, title: kind === "duplicate" ? "Already checked in" : kind === "forbidden" ? "Not authorised" : "Invalid pass", detail: err.message, at: Date.now() } as ScanResult, ...r].slice(0, 8));
      } finally {
        setBusy(false);
      }
    },
    [eventId, onScanned, toast],
  );

  useEffect(() => {
    if (!camera) return;
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setInterval> | null = null;
    const Ctor = (window as unknown as { BarcodeDetector: new (o: { formats: string[] }) => Detector }).BarcodeDetector;
    const detector = new Ctor({ formats: ["qr_code"] });
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: "environment" } })
      .then((s) => {
        stream = s;
        if (videoRef.current) {
          videoRef.current.srcObject = s;
          void videoRef.current.play();
        }
        timer = setInterval(async () => {
          if (!videoRef.current || videoRef.current.readyState < 2) return;
          const found = await detector.detect(videoRef.current).catch(() => []);
          const value = found[0]?.rawValue;
          if (value && (value !== lastRef.current.v || Date.now() - lastRef.current.t > 4000)) {
            lastRef.current = { v: value, t: Date.now() };
            void submit(value);
          }
        }, 500);
      })
      .catch(() => {
        toast("error", "Camera unavailable", "Allow camera access or use manual entry.");
        setCamera(false);
      });
    return () => {
      if (timer) clearInterval(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [camera, submit, toast]);

  const tone = { success: "border-emerald-200 bg-emerald-50 text-emerald-800", duplicate: "border-amber-200 bg-amber-50 text-amber-900", invalid: "border-red-200 bg-red-50 text-red-800", forbidden: "border-red-200 bg-red-50 text-red-800" };
  const Icon = { success: CheckCircle2, duplicate: AlertTriangle, invalid: XCircle, forbidden: XCircle };
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card className="space-y-4 p-5">
        <h3 className="flex items-center gap-2 font-semibold"><ScanLine className="size-5 text-brand-700" />Scan QR pass</h3>
        {cameraSupported && (
          <div className="space-y-3">
            <div className={cx("relative overflow-hidden rounded-xl bg-slate-900", camera ? "aspect-video" : "hidden")}>
              <video ref={videoRef} className="h-full w-full object-cover" muted playsInline />
              <div className="pointer-events-none absolute inset-8 rounded-2xl border-2 border-white/70" />
            </div>
            <Button variant={camera ? "outline" : "secondary"} icon={camera ? <CameraOff className="size-4" /> : <Camera className="size-4" />} onClick={() => setCamera((c) => !c)} className="w-full">{camera ? "Stop camera" : "Start camera scanner"}</Button>
          </div>
        )}
        <form onSubmit={(e) => { e.preventDefault(); void submit(code); }} className="space-y-2">
          <label className="label" htmlFor="code">Manual entry</label>
          <div className="flex gap-2">
            <input id="code" className="input font-mono uppercase" placeholder="CE-XXXX-XXXX" value={code} onChange={(e) => setCode(e.target.value)} autoComplete="off" />
            <Button type="submit" loading={busy}>Verify</Button>
          </div>
          <p className="text-xs text-slate-500">Enter the pass code shown under the student&apos;s QR, or paste the scanned token.</p>
        </form>
      </Card>
      <Card className="p-5">
        <h3 className="mb-3 font-semibold">Scan feed</h3>
        {results.length === 0 ? <p className="text-sm text-slate-500">Results appear here instantly — success, duplicate or invalid.</p> : (
          <ul className="space-y-2">
            {results.map((r) => {
              const I = Icon[r.kind];
              return <li key={r.at} className={cx("flex animate-fade-in items-start gap-3 rounded-xl border p-3", tone[r.kind])}><I className="mt-0.5 size-5 shrink-0" /><div className="min-w-0"><p className="text-sm font-semibold">{r.title}</p><p className="text-xs opacity-80">{r.detail}</p></div><span className="ml-auto text-[10px] opacity-60">{timeAgo(new Date(r.at))}</span></li>;
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}

export default function OrganizerEvent() {
  const { id } = useParams<{ id: string }>();
  const eventId = Number(id);
  const regs = useApi<RegData>(`/api/events/${id}/registrations`);
  const dash = useApi<{ stats: EventStat[]; insights: Insight[] }>("/api/club/dashboard");
  const [tab, setTab] = useState<Tab>("overview");
  const [flash, setFlash] = useState(false);
  const reloadRegs = regs.reload;
  useLiveEvent(["registration:new", "attendance:new"], (m) => {
    if (Number(m.data.eventId) !== eventId) return;
    void reloadRegs(true);
    setFlash(true);
    setTimeout(() => setFlash(false), 800);
  });
  if (regs.error) return <ErrorState message={regs.error.message} onRetry={() => regs.reload()} />;
  if (regs.loading || !regs.data) return <div className="space-y-4"><Skeleton className="h-24 rounded-2xl" /><Skeleton className="h-96 rounded-2xl" /></div>;
  const { event, items, registered, attended } = regs.data;
  const stat = dash.data?.stats.find((s) => s.id === eventId);
  const insights = dash.data?.insights.filter((i) => i.eventId === eventId) ?? [];
  const attendees = items.filter((r) => r.status === "attended");
  const columns = [
    { key: "name", header: "Student", searchValue: (r: Reg) => `${r.name} ${r.rollNo} ${r.email} ${r.code}`, render: (r: Reg) => <div><p className="font-medium">{r.name}{r.volunteer && <Chip tone="violet" className="ml-1.5">Volunteer</Chip>}</p><p className="text-xs text-slate-500">{r.email}</p></div> },
    { key: "roll", header: "Roll / Dept", searchValue: (r: Reg) => `${r.department}`, render: (r: Reg) => <span className="tabular text-slate-600">{r.rollNo} · {r.department} · S{r.semester}</span> },
    { key: "code", header: "Pass", render: (r: Reg) => <span className="font-mono text-xs">{r.code}</span> },
    { key: "status", header: "Status", searchValue: (r: Reg) => r.status, render: (r: Reg) => <Chip tone={r.status === "attended" ? "green" : "blue"} className="capitalize">{r.status}</Chip> },
    { key: "at", header: "Registered", render: (r: Reg) => <span className="text-xs text-slate-500">{timeAgo(r.registeredAt)}</span> },
  ];
  return (
    <>
      <Link href="/club/events" className="mb-3 inline-flex items-center gap-1 text-sm font-medium text-slate-500 hover:text-brand-700"><ArrowLeft className="size-4" />Event manager</Link>
      <PageHeader eyebrow={`${event.category} · ${fmtDateTime(event.startAt)}`} title={event.title} subtitle={event.venue}
        actions={<><Button variant="outline" href={`/events/${event.id}`} icon={<ExternalLink className="size-4" />}>Public page</Button><Button variant="outline" href={`/club/events/${event.id}/edit`} icon={<Pencil className="size-4" />}>Edit</Button><Button onClick={() => setTab("scan")} icon={<ScanLine className="size-4" />}>Scan attendance</Button></>} />
      <div className={cx("mb-6 grid gap-4 transition sm:grid-cols-2 lg:grid-cols-4", flash && "scale-[1.005]")}>
        <StatCard label="Registered" value={registered} hint={`of ${event.capacity} seats`} />
        <StatCard label="Checked in" value={attended} hint="live" />
        <StatCard label="Attendance rate" value={registered ? Math.round((attended / registered) * 100) : 0} suffix="%" />
        <div className="card p-5"><p className="text-sm font-medium text-slate-500">Event health</p><div className="mt-3">{stat ? <StatusChip health={stat.health} /> : <Skeleton className="h-6 w-28" />}</div><ProgressBar value={registered} max={event.capacity} className="mt-4" showLabel /></div>
      </div>
      <Tabs value={tab} onChange={setTab} tabs={[{ id: "overview", label: "Capacity" }, { id: "registrations", label: `Registrations (${registered})` }, { id: "scan", label: "QR scan" }, { id: "attendance", label: `Attendance (${attended})` }, { id: "intelligence", label: "AI intelligence" }]} />
      {tab === "overview" && (
        <Card className="space-y-4 p-5">
          <h3 className="font-semibold">Live capacity monitor</h3>
          <div className="flex items-end gap-2"><p className="tabular text-5xl font-semibold">{registered}</p><p className="pb-2 text-slate-500">/ {event.capacity} seats · {Math.max(0, event.capacity - registered)} left</p></div>
          <ProgressBar value={registered} max={event.capacity} showLabel />
          <div><p className="mb-1 text-sm text-slate-500">Check-in progress</p><ProgressBar value={attended} max={Math.max(1, registered)} tone="green" showLabel /></div>
          <p className="text-xs text-slate-500">Counts update in real time as students register and get scanned.</p>
        </Card>
      )}
      {tab === "registrations" && <DataTable rows={items} rowKey={(r) => r.id} columns={columns} searchPlaceholder="Search name, roll no, pass…" emptyTitle="No registrations yet" toolbar={<Button size="sm" variant="outline" icon={<Download className="size-3.5" />} href={`/api/events/${event.id}/registrations?format=csv`}>Export CSV</Button>} />}
      {tab === "scan" && <Scanner eventId={event.id} onScanned={() => void regs.reload(true)} />}
      {tab === "attendance" && <DataTable rows={attendees} rowKey={(r) => r.id} searchPlaceholder="Search attendees…" emptyTitle="No check-ins yet" emptyHint="Scan QR passes at the venue to mark attendance."
        toolbar={<Button size="sm" variant="outline" icon={<Download className="size-3.5" />} href={`/api/events/${event.id}/registrations?format=csv`}>Export report</Button>}
        columns={[columns[0], columns[1], { key: "time", header: "Checked in", render: (r: Reg) => <span className="tabular text-slate-600">{r.attendedAt ? fmtTime(r.attendedAt) : "—"}</span> }, { key: "cert", header: "Certificate", render: (r: Reg) => r.certificateId ? <Link href={`/verify/certificate/${r.certificateId}`} className="font-mono text-xs text-brand-700 hover:underline">{r.certificateId}</Link> : <span className="text-xs text-slate-400">—</span> }]} />}
      {tab === "intelligence" && (dash.loading ? <Skeleton className="h-40 rounded-2xl" /> : stat ? (
        <div className="space-y-4">
          <Card className="grid gap-4 p-5 sm:grid-cols-4">
            <div><p className="text-xs text-slate-500">Fill rate</p><p className="tabular text-2xl font-semibold">{Math.round(stat.fill * 100)}%</p></div>
            <div><p className="text-xs text-slate-500">{stat.isPast ? "Attendance" : "Days to event"}</p><p className="tabular text-2xl font-semibold">{stat.isPast ? `${Math.round((stat.attendanceRate ?? 0) * 100)}%` : stat.daysUntil}</p></div>
            <div><p className="text-xs text-slate-500">Seats left</p><p className="tabular text-2xl font-semibold">{Math.max(0, stat.capacity - stat.registered)}</p></div>
            <div><p className="text-xs text-slate-500">Classification</p><div className="mt-1"><StatusChip health={stat.health} /></div></div>
          </Card>
          <InsightList insights={insights.length ? insights : [{ icon: stat.health === "high_demand" ? "🔥" : stat.health === "completed" ? "✅" : "🟢", tone: "info", title: stat.title, message: `${stat.registered}/${stat.capacity} seats filled (${Math.round(stat.fill * 100)}%)${stat.isPast ? `, ${stat.attended} attended (${Math.round((stat.attendanceRate ?? 0) * 100)}%)` : `, ${stat.daysUntil} days to go`}.`, recommendation: stat.isPast ? "Share photos and certificates to keep momentum for your next event." : "On track — send a reminder 24 hours before to keep no-shows low." }]} />
          <Link href="/club/insights" className="text-sm font-semibold text-brand-700 hover:underline">Ask the AI about all your events →</Link>
        </div>
      ) : <ErrorState message="Intelligence unavailable for this event." />)}
    </>
  );
}
