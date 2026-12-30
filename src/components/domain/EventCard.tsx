"use client";
import Link from "next/link";
import { MapPin, Users } from "lucide-react";
import { Chip, ProgressBar, StatusChip } from "@/components/ui/kit";
import { dayParts, fmtTime } from "@/lib/client";
import type { EventStat } from "@/lib/types";
import { EventBanner } from "./EventBanner";

export function EventCard({ event, href, registered, showHealth = true }: { event: EventStat; href?: string; registered?: boolean; showHealth?: boolean }) {
  const d = dayParts(event.startAt);
  const left = Math.max(0, event.capacity - event.registered);
  return (
    <Link href={href ?? `/events/${event.id}`} className="card lift group flex flex-col overflow-hidden focus-visible:ring-4 focus-visible:ring-brand-200">
      <div className="relative">
        <EventBanner banner={event.banner} category={event.category} title={event.title} className="h-32" />
        <div className="absolute top-3 right-3 flex flex-col items-center rounded-xl bg-white px-2.5 py-1 text-center shadow-sm">
          <span className="text-[10px] font-semibold text-brand-700">{d.month}</span>
          <span className="tabular text-lg leading-none font-semibold">{d.day}</span>
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <Chip tone="brand">{event.type}</Chip>
          {showHealth && <StatusChip health={event.health} />}
          {registered && <Chip tone="green">Registered ✓</Chip>}
        </div>
        <div>
          <h3 className="line-clamp-2 font-semibold text-slate-900 group-hover:text-brand-800">{event.title}</h3>
          <p className="mt-0.5 text-xs text-slate-500">{event.clubName}</p>
        </div>
        <div className="space-y-1 text-xs text-slate-600">
          <p className="flex items-center gap-1.5"><MapPin className="size-3.5 text-slate-400" />{event.venue} · {d.weekday} {fmtTime(event.startAt)}</p>
          <p className="flex items-center gap-1.5"><Users className="size-3.5 text-slate-400" /><span className="tabular">{event.registered}/{event.capacity}</span> registered{!event.isPast && ` · ${left} seats left`}</p>
        </div>
        <ProgressBar value={event.registered} max={event.capacity} className="mt-auto" showLabel />
      </div>
    </Link>
  );
}
