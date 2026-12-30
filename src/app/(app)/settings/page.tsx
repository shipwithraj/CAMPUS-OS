"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { LogOut, Mail, Shield, UserCog } from "lucide-react";
import { useAuth, useLive } from "@/components/providers";
import { Button, Card, Chip, ConfirmModal, PageHeader } from "@/components/ui/kit";

export default function Settings() {
  const { user, club, logout } = useAuth();
  const { connected } = useLive();
  const router = useRouter();
  const [confirm, setConfirm] = useState(false);
  if (!user) return null;
  const rows = [
    { icon: Mail, label: "Email", value: user.email },
    { icon: UserCog, label: "Role", value: <Chip tone="brand" className="capitalize">{user.role}</Chip> },
    { icon: Shield, label: "Account", value: <Chip tone={user.suspended ? "red" : "green"}>{user.suspended ? "Suspended" : "Active"}</Chip> },
    ...(user.role === "student" ? [{ icon: Shield, label: "Verification", value: <Chip tone={user.verificationStatus === "approved" ? "green" : user.verificationStatus === "pending" ? "amber" : "slate"} className="capitalize">{user.verificationStatus}</Chip> }] : []),
    ...(club ? [{ icon: UserCog, label: "Club", value: club.name }] : []),
  ];
  return (
    <>
      <PageHeader eyebrow="Settings" title="Account settings" />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5 sm:p-6">
          <h2 className="mb-4 font-semibold">Account</h2>
          <dl className="divide-y divide-slate-100">
            {rows.map((r) => <div key={r.label} className="flex items-center justify-between gap-3 py-3 text-sm"><dt className="flex items-center gap-2 text-slate-500"><r.icon className="size-4" />{r.label}</dt><dd className="truncate font-medium text-slate-900">{r.value}</dd></div>)}
          </dl>
        </Card>
        <Card className="space-y-4 p-5 sm:p-6">
          <h2 className="font-semibold">Notifications & sessions</h2>
          <div className="flex items-center justify-between rounded-xl bg-slate-50 p-3 text-sm"><span>Real-time updates</span><Chip tone={connected ? "green" : "slate"}>{connected ? "Connected" : "Reconnecting"}</Chip></div>
          <div className="flex items-center justify-between rounded-xl bg-slate-50 p-3 text-sm"><span>Event reminders (24h before)</span><Chip tone="green">On</Chip></div>
          <div className="flex items-center justify-between rounded-xl bg-slate-50 p-3 text-sm"><span>Email confirmations</span><Chip tone="green">On</Chip></div>
          <Button variant="danger" icon={<LogOut className="size-4" />} onClick={() => setConfirm(true)}>Sign out</Button>
        </Card>
      </div>
      <ConfirmModal open={confirm} title="Sign out?" message="You'll need to sign in again to access your dashboard." confirmLabel="Sign out" danger onClose={() => setConfirm(false)} onConfirm={async () => { await logout(); router.replace("/login"); }} />
    </>
  );
}
