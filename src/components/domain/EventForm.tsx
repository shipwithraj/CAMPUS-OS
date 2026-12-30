"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ImagePlus, Plus, Save, Trash2 } from "lucide-react";
import { useToast } from "@/components/providers";
import { Button, Card, Input, Select, Textarea } from "@/components/ui/kit";
import { api, ApiError, toLocalInput } from "@/lib/client";
import { CATEGORIES, EVENT_TYPES } from "@/lib/taxonomy";
import { EventBanner } from "./EventBanner";

export type EventFormValues = {
  title: string; description: string; category: string; type: string; venue: string; capacity: string; startAt: string; endAt: string; deadline: string;
  rules: string; banner: string | null; certificateEnabled: boolean; schedule: { time: string; title: string }[];
};

export function emptyEvent(): EventFormValues {
  const start = new Date(Date.now() + 14 * 86400000);
  start.setHours(10, 0, 0, 0);
  return {
    title: "", description: "", category: "Coding", type: "Workshop", venue: "", capacity: "60",
    startAt: toLocalInput(start), endAt: toLocalInput(new Date(start.getTime() + 3 * 3600000)), deadline: toLocalInput(new Date(start.getTime() - 86400000)),
    rules: "Carry your college ID card and QR pass.\nReport 15 minutes before the start time.", banner: null, certificateEnabled: true,
    schedule: [{ time: "10:00", title: "Registration & welcome" }, { time: "10:30", title: "Main session" }],
  };
}

function validate(v: EventFormValues, creating: boolean) {
  const e: Record<string, string> = {};
  if (v.title.trim().length < 5) e.title = "Title must be at least 5 characters";
  if (v.description.trim().length < 20) e.description = "Description must be at least 20 characters";
  if (v.venue.trim().length < 2) e.venue = "Venue is required";
  const cap = Number(v.capacity);
  if (!Number.isInteger(cap) || cap < 10 || cap > 2000) e.capacity = "Capacity must be between 10 and 2000";
  const s = new Date(v.startAt).getTime(), en = new Date(v.endAt).getTime(), d = new Date(v.deadline).getTime();
  if (!v.startAt || Number.isNaN(s)) e.startAt = "Start time is required";
  else if (creating && s < Date.now()) e.startAt = "Start time must be in the future";
  if (!v.endAt || en <= s) e.endAt = "End time must be after the start time";
  if (!v.deadline || d > s) e.deadline = "Deadline must be before the event starts";
  return e;
}

export function EventForm({ initial, eventId }: { initial: EventFormValues; eventId?: number }) {
  const router = useRouter();
  const toast = useToast();
  const [v, setV] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const set = <K extends keyof EventFormValues>(k: K, val: EventFormValues[K]) => {
    setV((x) => ({ ...x, [k]: val }));
    setErrors((e) => ({ ...e, [k]: "" }));
  };
  const upload = (file: File) => {
    if (file.size > 3_000_000) return toast("error", "Image too large", "Choose an image under 3 MB.");
    const reader = new FileReader();
    reader.onload = async () => {
      setUploading(true);
      try {
        const res = await api<{ url: string; storage: string }>("/api/uploads", { body: { dataUrl: reader.result } });
        set("banner", res.url);
        toast("success", "Banner uploaded", res.storage === "cloudinary" ? "Stored on Cloudinary" : "Stored locally");
      } catch (e) {
        toast("error", "Upload failed", e instanceof ApiError ? e.message : undefined);
      } finally {
        setUploading(false);
      }
    };
    reader.readAsDataURL(file);
  };
  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    const e = validate(v, !eventId);
    setErrors(e);
    if (Object.keys(e).length) return toast("warning", "Please fix the highlighted fields");
    setBusy(true);
    try {
      const body = { ...v, capacity: Number(v.capacity), startAt: new Date(v.startAt).toISOString(), endAt: new Date(v.endAt).toISOString(), deadline: new Date(v.deadline).toISOString(), schedule: v.schedule.filter((s) => s.time && s.title) };
      const saved = await api<{ id: number }>(eventId ? `/api/events/${eventId}` : "/api/events", { method: eventId ? "PUT" : "POST", body });
      toast("success", eventId ? "Event updated" : "Event published", v.title);
      router.push(`/club/events/${saved.id}`);
    } catch (err) {
      if (err instanceof ApiError && err.details) setErrors(err.details);
      toast("error", "Could not save event", err instanceof ApiError ? err.message : undefined);
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={submit} className="grid gap-6 lg:grid-cols-3" noValidate>
      <div className="space-y-6 lg:col-span-2">
        <Card className="space-y-4 p-5 sm:p-6">
          <h2 className="font-semibold">Basics</h2>
          <Input label="Title" value={v.title} onChange={(e) => set("title", e.target.value)} error={errors.title} placeholder="e.g. GenAI Bootcamp" />
          <Textarea label="Description" value={v.description} onChange={(e) => set("description", e.target.value)} error={errors.description} rows={5} placeholder="What will participants learn or do?" />
          <div className="grid gap-4 sm:grid-cols-3">
            <Select label="Category" value={v.category} onChange={(e) => set("category", e.target.value)}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</Select>
            <Select label="Type" value={v.type} onChange={(e) => set("type", e.target.value)} hint={v.type === "Workshop" ? "+75 bonus points on completion" : undefined}>{EVENT_TYPES.map((c) => <option key={c}>{c}</option>)}</Select>
            <Input label="Capacity" type="number" min={10} value={v.capacity} onChange={(e) => set("capacity", e.target.value)} error={errors.capacity} />
          </div>
          <Input label="Venue" value={v.venue} onChange={(e) => set("venue", e.target.value)} error={errors.venue} placeholder="Seminar Hall A" />
        </Card>
        <Card className="space-y-4 p-5 sm:p-6">
          <h2 className="font-semibold">Date & time</h2>
          <div className="grid gap-4 sm:grid-cols-3">
            <Input label="Starts" type="datetime-local" value={v.startAt} onChange={(e) => set("startAt", e.target.value)} error={errors.startAt} />
            <Input label="Ends" type="datetime-local" value={v.endAt} onChange={(e) => set("endAt", e.target.value)} error={errors.endAt} />
            <Input label="Registration deadline" type="datetime-local" value={v.deadline} onChange={(e) => set("deadline", e.target.value)} error={errors.deadline} />
          </div>
        </Card>
        <Card className="space-y-4 p-5 sm:p-6">
          <div className="flex items-center justify-between"><h2 className="font-semibold">Schedule</h2><Button type="button" size="sm" variant="secondary" icon={<Plus className="size-3.5" />} onClick={() => set("schedule", [...v.schedule, { time: "", title: "" }])}>Add slot</Button></div>
          {v.schedule.map((s, i) => (
            <div key={i} className="flex gap-2">
              <input className="input w-28" placeholder="10:00" value={s.time} onChange={(e) => set("schedule", v.schedule.map((x, j) => (j === i ? { ...x, time: e.target.value } : x)))} aria-label="Slot time" />
              <input className="input flex-1" placeholder="Session title" value={s.title} onChange={(e) => set("schedule", v.schedule.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))} aria-label="Slot title" />
              <Button type="button" variant="ghost" aria-label="Remove slot" onClick={() => set("schedule", v.schedule.filter((_, j) => j !== i))}><Trash2 className="size-4" /></Button>
            </div>
          ))}
          <Textarea label="Rules (one per line)" value={v.rules} onChange={(e) => set("rules", e.target.value)} rows={4} />
        </Card>
      </div>
      <div className="space-y-6">
        <Card className="space-y-3 p-5">
          <h2 className="font-semibold">Banner</h2>
          <div className="overflow-hidden rounded-xl"><EventBanner banner={v.banner} category={v.category} title={v.title || "Preview"} className="h-36" /></div>
          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 p-3 text-sm font-medium text-slate-600 transition hover:border-brand-400 hover:bg-brand-50">
            <ImagePlus className="size-4" />{uploading ? "Uploading…" : "Upload image"}
            <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
          </label>
          {v.banner && <Button type="button" variant="ghost" size="sm" onClick={() => set("banner", null)}>Use category gradient</Button>}
        </Card>
        <Card className="space-y-3 p-5">
          <label className="flex items-center justify-between gap-3 text-sm font-medium"><span>Issue certificates on attendance</span><input type="checkbox" className="size-5 accent-brand-700" checked={v.certificateEnabled} onChange={(e) => set("certificateEnabled", e.target.checked)} /></label>
          <Button type="submit" loading={busy} icon={<Save className="size-4" />} className="w-full">{eventId ? "Save changes" : "Publish event"}</Button>
        </Card>
      </div>
    </form>
  );
}
