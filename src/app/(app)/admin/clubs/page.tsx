"use client";
import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { useToast } from "@/components/providers";
import { Button, Card, Chip, ConfirmModal, ErrorState, PageHeader, SkeletonGrid } from "@/components/ui/kit";
import { useApi } from "@/hooks/useApi";
import { api } from "@/lib/client";

type Club = { id: number; name: string; description: string; coordinator: string; focus: string; approved: boolean; events: number; registrations: number; attended: number };

export default function AdminClubs() {
  const toast = useToast();
  const { data, error, loading, reload, setData } = useApi<Club[]>("/api/admin/clubs");
  const [confirm, setConfirm] = useState<Club | null>(null);
  const toggle = async (c: Club) => {
    const row = await api<Club>("/api/admin/clubs", { method: "PATCH", body: { id: c.id, approved: !c.approved } });
    setData((d) => d?.map((x) => (x.id === c.id ? { ...x, approved: row.approved } : x)) ?? d);
    toast("success", row.approved ? "Club approved" : "Approval revoked", c.name);
    setConfirm(null);
  };
  return (
    <>
      <PageHeader eyebrow="Management" title="Clubs" subtitle="Approve organizers and compare their participation." />
      {error ? <ErrorState message={error.message} onRetry={() => reload()} /> : loading || !data ? <SkeletonGrid count={6} className="h-52" /> : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {data.map((c, i) => (
            <Card key={c.id} hover className="flex flex-col gap-3 p-5">
              <div className="flex items-start justify-between gap-2"><div><p className="font-semibold">{c.name}</p><p className="text-xs text-slate-500">{c.coordinator}</p></div><Chip tone={c.approved ? "green" : "amber"}>{c.approved ? "Approved" : "Pending"}</Chip></div>
              <p className="line-clamp-2 text-sm text-slate-600">{c.description}</p>
              <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-center">
                <div><p className="tabular text-lg font-semibold">{c.events}</p><p className="text-[11px] text-slate-500">Events</p></div>
                <div><p className="tabular text-lg font-semibold">{c.registrations}</p><p className="text-[11px] text-slate-500">Registrations</p></div>
                <div><p className="tabular text-lg font-semibold">{c.registrations ? Math.round((c.attended / c.registrations) * 100) : 0}%</p><p className="text-[11px] text-slate-500">Attended</p></div>
              </div>
              <div className="mt-auto flex items-center justify-between">{i === 0 && <Chip tone="violet">🏆 Top club</Chip>}<Button size="sm" variant={c.approved ? "ghost" : "primary"} className="ml-auto" icon={c.approved ? undefined : <CheckCircle2 className="size-3.5" />} onClick={() => (c.approved ? setConfirm(c) : void toggle(c))}>{c.approved ? "Revoke approval" : "Approve"}</Button></div>
            </Card>
          ))}
        </div>
      )}
      <ConfirmModal open={!!confirm} danger title="Revoke club approval?" confirmLabel="Revoke" onClose={() => setConfirm(null)} onConfirm={() => confirm && void toggle(confirm)} message={<>{confirm?.name} will be hidden from platform club counts until re-approved.</>} />
    </>
  );
}
