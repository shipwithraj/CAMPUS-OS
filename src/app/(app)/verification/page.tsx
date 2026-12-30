"use client";
import { useState } from "react";
import { CheckCircle2, Clock, Send, ShieldCheck, XCircle } from "lucide-react";
import { useAuth, useToast } from "@/components/providers";
import { Button, Card, Chip, cx, ErrorState, Input, PageHeader, Skeleton } from "@/components/ui/kit";
import { useApi } from "@/hooks/useApi";
import { api, ApiError, fmtDateTime } from "@/lib/client";

type V = { status: string; rollNo: string | null; history: { id: number; rollNo: string; status: string; createdAt: string; reviewedAt: string | null }[] };
const STEPS = [{ id: "submitted", label: "Submitted" }, { id: "pending", label: "Under review" }, { id: "approved", label: "Verified" }];

export default function Verification() {
  const { refresh } = useAuth();
  const toast = useToast();
  const { data, error, loading, reload } = useApi<V>("/api/verification");
  const [roll, setRoll] = useState<string | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  if (error) return <ErrorState message={error.message} onRetry={() => reload()} />;
  if (loading || !data) return <Skeleton className="h-72 rounded-2xl" />;
  const value = roll ?? data.rollNo ?? "";
  const stage = data.status === "approved" ? 3 : data.status === "pending" ? 2 : data.status === "rejected" ? 1 : 0;
  const submit = async () => {
    if (!/^\d{12}$/.test(value)) return setErr("Roll number must be 12 digits (e.g. 220160116001)");
    setBusy(true);
    try {
      await api("/api/verification", { body: { rollNo: value } });
      toast("success", "Request submitted", "An admin will review your roll number shortly.");
      await Promise.all([reload(true), refresh()]);
    } catch (e) {
      toast("error", "Could not submit", e instanceof ApiError ? e.message : undefined);
    } finally {
      setBusy(false);
    }
  };
  const chip = { approved: <Chip tone="green"><CheckCircle2 className="size-3" />Approved</Chip>, pending: <Chip tone="amber"><Clock className="size-3" />Pending</Chip>, rejected: <Chip tone="red"><XCircle className="size-3" />Rejected</Chip>, unverified: <Chip>Not submitted</Chip> }[data.status];
  return (
    <>
      <PageHeader eyebrow="Verification" title="Student verification" subtitle="Verify your roll number so certificates carry your official identity." />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="space-y-6 p-5 sm:p-6 lg:col-span-2">
          <div className="flex items-center justify-between"><h2 className="font-semibold">Current status</h2>{chip}</div>
          <ol className="grid grid-cols-3 gap-2">
            {STEPS.map((s, i) => (
              <li key={s.id} className="flex flex-col items-center gap-2 text-center">
                <span className={cx("grid size-9 place-items-center rounded-full text-sm font-bold", i < stage ? "bg-brand-700 text-white" : "bg-slate-100 text-slate-400")}>{i < stage ? "✓" : i + 1}</span>
                <span className={cx("text-xs font-medium", i < stage ? "text-brand-800" : "text-slate-500")}>{s.label}</span>
              </li>
            ))}
          </ol>
          {data.status !== "approved" && data.status !== "pending" && (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
              <div className="flex-1"><Input label="Roll number" value={value} onChange={(e) => { setRoll(e.target.value); setErr(""); }} error={err} placeholder="220160116001" inputMode="numeric" /></div>
              <Button onClick={submit} loading={busy} icon={<Send className="size-4" />} className="sm:mt-7">Request verification</Button>
            </div>
          )}
          {data.status === "pending" && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Your request for roll number <b>{data.rollNo}</b> is awaiting admin approval. You&apos;ll get a notification once it&apos;s reviewed.</p>}
          {data.status === "approved" && <p className="flex items-center gap-2 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900"><ShieldCheck className="size-5" />Roll number <b>{data.rollNo}</b> is verified.</p>}
        </Card>
        <Card className="p-5">
          <h2 className="mb-3 font-semibold">Request history</h2>
          {data.history.length ? <ul className="space-y-3">{data.history.map((h) => <li key={h.id} className="rounded-xl border border-slate-100 p-3 text-sm"><div className="flex justify-between"><span className="tabular font-medium">{h.rollNo}</span><Chip tone={h.status === "approved" ? "green" : h.status === "pending" ? "amber" : "red"}>{h.status}</Chip></div><p className="mt-1 text-xs text-slate-500">{fmtDateTime(h.createdAt)}</p></li>)}</ul> : <p className="text-sm text-slate-500">No requests yet.</p>}
        </Card>
      </div>
    </>
  );
}
