"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Building2, GraduationCap, LogIn, ShieldCheck } from "lucide-react";
import { useAuth, useToast } from "@/components/providers";
import { Brand } from "@/components/shell/AppShell";
import { Button, Card, Input } from "@/components/ui/kit";
import { ApiError } from "@/lib/client";
import { canAccess, HOME } from "@/lib/nav";

const DEMOS = [
  { label: "Demo Student", sub: "Aarav Shah · IT", email: "student@campusos.in", password: "Student@123", icon: GraduationCap },
  { label: "Demo Club", sub: "Coding Club", email: "club@campusos.in", password: "Club@123", icon: Building2 },
  { label: "Demo Admin", sub: "Super admin", email: "admin@campusos.in", password: "Admin@123", icon: ShieldCheck },
];

export default function Login() {
  const { login, user, ready } = useAuth();
  const toast = useToast();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const next = () => (typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("next") : null);
  useEffect(() => {
    if (ready && user) router.replace(next() && canAccess(next()!, user.role) ? next()! : HOME[user.role]);
  }, [ready, user, router]);
  const doLogin = async (e: string, p: string, key: string) => {
    const errs: Record<string, string> = {};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) errs.email = "Enter a valid email";
    if (!p) errs.password = "Password is required";
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(key);
    try {
      const u = await login(e, p);
      toast("success", `Welcome back, ${u.name.split(" ")[0]}!`);
    } catch (err) {
      toast("error", "Sign in failed", err instanceof ApiError ? err.message : undefined);
    } finally {
      setBusy(null);
    }
  };
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="hidden flex-col justify-between bg-gradient-to-br from-brand-900 to-brand-700 p-12 text-white lg:flex">
        <div className="[&_p]:!text-white"><Brand /></div>
        <div><h1 className="text-4xl font-semibold">Every campus event, one smart platform.</h1><p className="mt-3 max-w-md text-brand-50/90">AI recommendations, QR attendance, verified certificates and live analytics for students, clubs and administrators.</p></div>
        <p className="text-sm text-brand-100">CampusOS · Smart Campus Event & Engagement Platform</p>
      </div>
      <div className="flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-md space-y-6">
          <div className="lg:hidden"><Brand /></div>
          <div><h2 className="text-2xl font-semibold">Sign in</h2><p className="text-sm text-slate-500">Use your campus account or a one-click demo.</p></div>
          <Card className="space-y-3 p-4">
            <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">One-click demo accounts</p>
            <div className="grid gap-2 sm:grid-cols-3">
              {DEMOS.map((d) => (
                <button key={d.email} onClick={() => void doLogin(d.email, d.password, d.email)} disabled={!!busy} className="flex flex-col items-center gap-1 rounded-xl border border-slate-200 p-3 text-center transition hover:-translate-y-0.5 hover:border-brand-300 hover:bg-brand-50 disabled:opacity-60">
                  <d.icon className="size-6 text-brand-700" />
                  <span className="text-sm font-semibold">{busy === d.email ? "Signing in…" : d.label}</span>
                  <span className="text-[11px] text-slate-500">{d.sub}</span>
                </button>
              ))}
            </div>
            <details className="text-xs text-slate-500"><summary className="cursor-pointer">Show demo credentials</summary><ul className="mt-2 space-y-0.5 font-mono">{DEMOS.map((d) => <li key={d.email}>{d.email} / {d.password}</li>)}</ul></details>
          </Card>
          <div className="flex items-center gap-3 text-xs text-slate-400"><span className="h-px flex-1 bg-slate-200" />or sign in with email<span className="h-px flex-1 bg-slate-200" /></div>
          <form onSubmit={(e) => { e.preventDefault(); void doLogin(email.trim(), password, "form"); }} className="space-y-4" noValidate>
            <Input label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} error={errors.email} autoComplete="email" placeholder="you@campusos.in" />
            <Input label="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} error={errors.password} autoComplete="current-password" />
            <Button type="submit" loading={busy === "form"} className="w-full" icon={<LogIn className="size-4" />}>Sign in</Button>
          </form>
          <p className="text-center text-sm text-slate-500">New here? <Link href="/register" className="font-semibold text-brand-700 hover:underline">Create a student account</Link></p>
        </div>
      </div>
    </div>
  );
}
