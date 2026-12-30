"use client";
import { useEffect, useState } from "react";
import { Database, Save } from "lucide-react";
import { useToast } from "@/components/providers";
import { Button, Card, Chip, ConfirmModal, ErrorState, Input, PageHeader, Skeleton } from "@/components/ui/kit";
import { useApi } from "@/hooks/useApi";
import { api, ApiError } from "@/lib/client";

type S = { institution: string; academicYear: string; registrationOpen: boolean; autoCertificates: boolean; reminderHours: number };
type Data = { settings: Partial<S>; integrations: Record<string, boolean> };
const LABELS: Record<string, string> = { groq: "Groq AI", resend: "Resend email", cloudinary: "Cloudinary uploads", realtime: "Real-time channel", scheduler: "Reminder scheduler" };
const FALLBACK: Record<string, string> = { groq: "Deterministic engine active", resend: "Emails logged to console", cloudinary: "Inline image storage" };

export default function AdminSettings() {
  const toast = useToast();
  const { data, error, loading, reload } = useApi<Data>("/api/admin/settings");
  const [form, setForm] = useState<S | null>(null);
  const [busy, setBusy] = useState(false);
  const [reseed, setReseed] = useState(false);
  useEffect(() => {
    if (data && !form) setForm({ institution: "", academicYear: "", registrationOpen: true, autoCertificates: true, reminderHours: 24, ...data.settings } as S);
  }, [data, form]);
  if (error) return <ErrorState message={error.message} onRetry={() => reload()} />;
  if (loading || !data || !form) return <Skeleton className="h-96 rounded-2xl" />;
  const save = async () => {
    setBusy(true);
    try {
      await api("/api/admin/settings", { method: "PUT", body: form });
      toast("success", "Settings saved");
    } catch (e) {
      toast("error", "Save failed", e instanceof ApiError ? e.message : undefined);
    } finally {
      setBusy(false);
    }
  };
  const doReseed = async () => {
    setBusy(true);
    try {
      const r = await api<Record<string, number>>("/api/admin/reseed", { method: "POST" });
      toast("success", "Demo data reseeded", `${r.events} events · ${r.students} students · ${r.registrations} registrations`);
      setReseed(false);
      setTimeout(() => window.location.reload(), 800);
    } catch (e) {
      toast("error", "Reseed failed", e instanceof ApiError ? e.message : undefined);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <PageHeader eyebrow="System" title="System settings" />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="space-y-4 p-5 sm:p-6">
          <h2 className="font-semibold">Institution</h2>
          <Input label="Institution name" value={form.institution} onChange={(e) => setForm({ ...form, institution: e.target.value })} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Academic year" value={form.academicYear} onChange={(e) => setForm({ ...form, academicYear: e.target.value })} />
            <Input label="Reminder (hours before)" type="number" min={1} max={72} value={form.reminderHours} onChange={(e) => setForm({ ...form, reminderHours: Number(e.target.value) })} />
          </div>
          {(["registrationOpen", "autoCertificates"] as const).map((k) => (
            <label key={k} className="flex items-center justify-between rounded-xl bg-slate-50 p-3 text-sm font-medium"><span>{k === "registrationOpen" ? "Student registrations open" : "Auto-issue certificates on attendance"}</span><input type="checkbox" className="size-5 accent-brand-700" checked={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.checked })} /></label>
          ))}
          <Button loading={busy} onClick={save} icon={<Save className="size-4" />}>Save settings</Button>
        </Card>
        <div className="space-y-6">
          <Card className="p-5 sm:p-6">
            <h2 className="mb-3 font-semibold">Integrations</h2>
            <ul className="divide-y divide-slate-100">
              {Object.entries(data.integrations).map(([k, on]) => <li key={k} className="flex items-center justify-between gap-3 py-3 text-sm"><span className="font-medium">{LABELS[k] ?? k}</span><span className="flex items-center gap-2">{!on && <span className="hidden text-xs text-slate-500 sm:inline">{FALLBACK[k]}</span>}<Chip tone={on ? "green" : "amber"}>{on ? "Connected" : "Fallback"}</Chip></span></li>)}
            </ul>
          </Card>
          <Card className="space-y-3 p-5 sm:p-6">
            <h2 className="font-semibold">Demo data</h2>
            <p className="text-sm text-slate-600">Wipe and regenerate the realistic demo dataset (clubs, 160 students, 43 events, registrations, attendance, certificates). Dates are re-anchored to today.</p>
            <Button variant="danger" icon={<Database className="size-4" />} onClick={() => setReseed(true)}>Reseed demo data</Button>
          </Card>
        </div>
      </div>
      <ConfirmModal open={reseed} danger loading={busy} title="Reseed all data?" confirmLabel="Wipe & reseed" onClose={() => setReseed(false)} onConfirm={doReseed} message="This permanently deletes every user, event, registration and certificate, then regenerates the demo dataset. Demo credentials stay the same." />
    </>
  );
}
