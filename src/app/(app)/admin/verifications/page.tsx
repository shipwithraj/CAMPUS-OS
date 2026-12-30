"use client";
import { useState } from "react";
import { Check, X } from "lucide-react";
import { useToast } from "@/components/providers";
import { Button, Chip, ConfirmModal, ErrorState, PageHeader, SkeletonRows, Tabs } from "@/components/ui/kit";
import { DataTable } from "@/components/ui/DataTable";
import { useApi } from "@/hooks/useApi";
import { api, ApiError, timeAgo } from "@/lib/client";

type Req = { id: number; rollNo: string; status: string; createdAt: string; name: string; email: string; department: string | null; semester: number | null; profileRoll: string | null };

export default function AdminVerifications() {
  const toast = useToast();
  const { data, error, loading, reload, setData } = useApi<Req[]>("/api/admin/verifications");
  const [tab, setTab] = useState<"pending" | "approved" | "rejected">("pending");
  const [reject, setReject] = useState<Req | null>(null);
  const decide = async (r: Req, status: "approved" | "rejected") => {
    try {
      await api("/api/admin/verifications", { method: "PATCH", body: { id: r.id, status } });
      setData((d) => d?.map((x) => (x.id === r.id ? { ...x, status } : x)) ?? d);
      toast("success", `Request ${status}`, `${r.name} has been notified.`);
    } catch (e) {
      toast("error", "Action failed", e instanceof ApiError ? e.message : undefined);
    } finally {
      setReject(null);
    }
  };
  const rows = (data ?? []).filter((r) => r.status === tab);
  const count = (s: string) => (data ?? []).filter((r) => r.status === s).length;
  return (
    <>
      <PageHeader eyebrow="Approvals" title="Student verifications" subtitle="Confirm roll numbers so certificates carry verified identities." />
      <Tabs value={tab} onChange={setTab} tabs={[{ id: "pending", label: `Pending (${count("pending")})` }, { id: "approved", label: `Approved (${count("approved")})` }, { id: "rejected", label: `Rejected (${count("rejected")})` }]} />
      {error ? <ErrorState message={error.message} onRetry={() => reload()} /> : loading || !data ? <SkeletonRows /> : (
        <DataTable rows={rows} rowKey={(r) => r.id} searchPlaceholder="Search name or roll no…" emptyTitle={`No ${tab} requests`}
          columns={[
            { key: "name", header: "Student", searchValue: (r) => `${r.name} ${r.rollNo} ${r.email}`, render: (r) => <div><p className="font-medium">{r.name}</p><p className="text-xs text-slate-500">{r.email}</p></div> },
            { key: "roll", header: "Roll number", render: (r) => <span className="tabular font-mono text-sm">{r.rollNo}</span> },
            { key: "dept", header: "Dept", render: (r) => <span className="text-slate-600">{r.department} · Sem {r.semester}</span> },
            { key: "at", header: "Requested", render: (r) => <span className="text-xs text-slate-500">{timeAgo(r.createdAt)}</span> },
            { key: "act", header: "", className: "text-right", render: (r) => r.status === "pending" ? <div className="flex justify-end gap-1"><Button size="sm" icon={<Check className="size-3.5" />} onClick={() => void decide(r, "approved")}>Approve</Button><Button size="sm" variant="ghost" icon={<X className="size-3.5" />} onClick={() => setReject(r)}>Reject</Button></div> : <Chip tone={r.status === "approved" ? "green" : "red"} className="capitalize">{r.status}</Chip> },
          ]} />
      )}
      <ConfirmModal open={!!reject} danger title="Reject verification?" confirmLabel="Reject" onClose={() => setReject(null)} onConfirm={() => reject && void decide(reject, "rejected")} message={<>{reject?.name} ({reject?.rollNo}) will be asked to resubmit.</>} />
    </>
  );
}
