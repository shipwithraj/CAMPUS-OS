"use client";
import { EventForm, emptyEvent } from "@/components/domain/EventForm";
import { PageHeader } from "@/components/ui/kit";

export default function NewEvent() {
  return (
    <>
      <PageHeader eyebrow="Event manager" title="Create a new event" subtitle="Published events appear instantly in student discovery and AI recommendations." />
      <EventForm initial={emptyEvent()} />
    </>
  );
}
