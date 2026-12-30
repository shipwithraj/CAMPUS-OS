"use client";
import { useState } from "react";
import { Ban, RotateCcw } from "lucide-react";
import { useToast } from "@/components/providers";
import { Button, Chip, ConfirmModal, ErrorState, PageHeader, SkeletonRows, Tabs } from "@/components/ui/kit";
import { DataTable } from "@/components/ui/DataTable";
import { useApi } from "@/hooks/useApi";
import { api, ApiError } from "@/lib/client";
import type { User } from "@/components/providers";

export default function AdminUsers() {
  const toast = useToast();
  const [role, setRole] = useState<"" | "student" | "club" | "admin">("");
  const { data, error, loading, reload, setData } = useApi<User[]>(`/api/admin/users${role ? `?role=${role}` : ""}`);
  const [confirm, setConfirm] = useState<User | null>(null);
  const [busy, setBusy] = useState(false);
  const patch = async (u: User, body: Record<string, unknown>) => {
    setBusy(true);
    try {
      const updated = await api<User>("/api/admin/users", { method: "PATCH", body: { id: u.id, ...body } });
      setData((d) => d?.map((x) => (x.id === u.id ? updated : x)) ?? d);
      toast("success", "User updated", updated.name);
    } catch (e) {
      toast("error", "Update failed", e instanceof ApiError ? e.message : undefined);
    } finally {
      setBusy(false);
      setConfirm(null);
    }
  };
  return (
    <>
      <PageHeader eyebrow="Management" title="Users" subtitle="Search, change roles and suspend accounts." />
      <Tabs value={role} onChange={setRole} tabs={[{ id: "", label: "All" }, { id: "student", label: "Students" }, { id: "club", label: "Clubs" }, { id: "admin", label: "Admins" }]} />
      {error ? <ErrorState message={error.message} onRetry={() => reload()} /> : loading || !data ? <SkeletonRows /> : (
        <DataTable rows={data} rowKey={(u) => u.id} searchPlaceholder="Search name, email, roll no…"
          columns={[
            { key: "name", header: "Name", searchValue: (u) => `${u.name} ${u.email} ${u.rollNo ?? ""}`, render: (u) => <div><p className="font-medium">{u.name}</p><p className="text-xs text-slate-500">{u.email}</p></div> },
            { key: "dept", header: "Dept / Roll", render: (u) => <span className="tabular text-slate-600">{u.department ? `${u.department} · ${u.rollNo}` : "—"}</span> },
            { key: "points", header: "Points", render: (u) => <span className="tabular font-semibold">{u.points}</span> },
            { key: "role", header: "Role", render: (u) => <select className="input h-8 w-28 py-0 text-xs" value={u.role} disabled={busy} onChange={(e) => void patch(u, { role: e.target.value })} aria-label={`Role for ${u.name}`}><option value="student">student</option><option value="club">club</option><option value="admin">admin</option></select> },
            { key: "status", header: "Status", render: (u) => <Chip tone={u.suspended ? "red" : "green"}>{u.suspended ? "Suspended" : "Active"}</Chip> },
            { key: "act", header: "", className: "text-right", render: (u) => u.suspended ? <Button size="sm" variant="outline" icon={<RotateCcw className="size-3.5" />} onClick={() => void patch(u, { suspended: false })}>Restore</Button> : <Button size="sm" variant="ghost" icon={<Ban className="size-3.5" />} onClick={() => setConfirm(u)}>Suspend</Button> },
          ]} />
      )}
      <ConfirmModal open={!!confirm} danger title="Suspend this account?" confirmLabel="Suspend" loading={busy} onClose={() => setConfirm(null)} onConfirm={() => confirm && void patch(confirm, { suspended: true })}
        message={<>Suspending <b>{confirm?.name}</b> immediately blocks sign-in and all actions. You can restore the account later.</>} />
    </>
  );
}
