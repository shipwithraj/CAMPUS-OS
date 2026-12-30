"use client";
import { useParams } from "next/navigation";
import { EventForm } from "@/components/domain/EventForm";
import { ErrorState, PageHeader, Skeleton } from "@/components/ui/kit";
import { useApi } from "@/hooks/useApi";
import { toLocalInput } from "@/lib/client";

type Ev = { id: number; title: string; description: string; category: string; type: string; venue: string; capacity: number; startAt: string; endAt: string; deadline: string; rules: string; banner: string | null; certificateEnabled: boolean; schedule: { time: string; title: string }[]; canManage: boolean };

export default function EditEvent() {
  const { id } = useParams<{ id: string }>();
  const { data, error, loading, reload } = useApi<Ev>(`/api/events/${id}`);
  if (error) return <ErrorState message={error.message} onRetry={() => reload()} />;
  if (loading || !data) return <Skeleton className="h-[600px] rounded-2xl" />;
  if (!data.canManage) return <ErrorState message="You can only edit your club's events." />;
  return (
    <>
      <PageHeader eyebrow="Event manager" title={`Edit: ${data.title}`} />
      <EventForm eventId={data.id} initial={{ ...data, capacity: String(data.capacity), startAt: toLocalInput(data.startAt), endAt: toLocalInput(data.endAt), deadline: toLocalInput(data.deadline) }} />
    </>
  );
}
