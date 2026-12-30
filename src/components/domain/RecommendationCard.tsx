"use client";
import Link from "next/link";
import { useState } from "react";
import { CheckCircle2, Sparkles } from "lucide-react";
import { Button, Chip } from "@/components/ui/kit";
import { useToast } from "@/components/providers";
import { api, ApiError, fmtShort, fmtTime } from "@/lib/client";
import type { Recommendation } from "@/lib/types";
import { EventBanner } from "./EventBanner";

export function RecommendationCard({ rec, onRegistered }: { rec: Recommendation; onRegistered?: (id: number) => void }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const register = async () => {
    setBusy(true);
    try {
      await api(`/api/events/${rec.id}/register`, { method: "POST", body: {} });
      setDone(true);
      toast("success", "You're registered!", `${rec.title} — your QR pass is ready.`);
      onRegistered?.(rec.id);
    } catch (e) {
      toast("error", "Registration failed", e instanceof ApiError ? e.message : undefined);
    } finally {
      setBusy(false);
    }
  };
  const tone = rec.matchScore >= 90 ? "bg-brand-700 text-white" : rec.matchScore >= 80 ? "bg-brand-600 text-white" : "bg-brand-100 text-brand-800";
  return (
    <div className="card lift flex flex-col overflow-hidden">
      <div className="relative">
        <EventBanner banner={rec.banner} category={rec.category} title={rec.title} className="h-24" />
        <span className={`tabular absolute top-3 right-3 flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold shadow ${tone}`}>
          <Sparkles className="size-3" /> {rec.matchScore}% match
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div>
          <Link href={`/events/${rec.id}`} className="line-clamp-1 font-semibold text-slate-900 hover:text-brand-800">{rec.title}</Link>
          <p className="text-xs text-slate-500">{rec.clubName} · {fmtShort(rec.startAt)}, {fmtTime(rec.startAt)} · {rec.venue}</p>
        </div>
        <div className="rounded-xl bg-slate-50 p-3">
          <p className="mb-1.5 text-[11px] font-semibold tracking-wide text-slate-500 uppercase">Why this event?</p>
          <ul className="space-y-1">
            {rec.reasons.map((r) => (
              <li key={r} className="flex items-start gap-1.5 text-xs text-slate-700"><CheckCircle2 className="mt-px size-3.5 shrink-0 text-emerald-600" />{r}</li>
            ))}
          </ul>
        </div>
        <div className="mt-auto flex items-center justify-between gap-2">
          <Chip tone="slate"><span className="tabular">{rec.capacity - rec.registered} seats left</span></Chip>
          {done ? <Button size="sm" variant="secondary" href={`/events/${rec.id}`}>View QR pass</Button> : <Button size="sm" loading={busy} onClick={register}>Register</Button>}
        </div>
      </div>
    </div>
  );
}
