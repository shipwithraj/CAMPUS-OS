"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { UserPlus } from "lucide-react";
import { useAuth, useToast } from "@/components/providers";
import { Brand } from "@/components/shell/AppShell";
import { Button, Card, cx, Input, Select } from "@/components/ui/kit";
import { api, ApiError } from "@/lib/client";
import { CATEGORIES, DEPARTMENTS } from "@/lib/taxonomy";

export default function Register() {
  const { refresh } = useAuth();
  const toast = useToast();
  const router = useRouter();
  const [f, setF] = useState({ name: "", email: "", password: "", department: "", rollNo: "" });
  const [interests, setInterests] = useState<string[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f, v: string) => { setF({ ...f, [k]: v }); setErrors((e) => ({ ...e, [k]: "" })); };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (f.name.trim().length < 2) errs.name = "Enter your full name";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email)) errs.email = "Enter a valid email";
    if (f.password.length < 8) errs.password = "Password must be at least 8 characters";
    if (f.rollNo && !/^\d{12}$/.test(f.rollNo)) errs.rollNo = "Roll number must be 12 digits";
    if (!interests.length) errs.interests = "Pick at least one interest";
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      await api("/api/auth/register", { body: { ...f, department: f.department || undefined, rollNo: f.rollNo || undefined, interests } });
      await refresh();
      toast("success", "Welcome to CampusOS!", "Your recommendations are ready.");
      router.replace("/student");
    } catch (err) {
      if (err instanceof ApiError && err.details) setErrors(err.details);
      toast("error", "Could not create account", err instanceof ApiError ? err.message : undefined);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="flex min-h-screen items-center justify-center p-4 py-10">
      <div className="w-full max-w-lg space-y-6">
        <Brand />
        <div><h1 className="text-2xl font-semibold">Create your student account</h1><p className="text-sm text-slate-500">Get personalised event recommendations from day one.</p></div>
        <Card className="p-5 sm:p-6">
          <form onSubmit={submit} className="space-y-4" noValidate>
            <Input label="Full name" value={f.name} onChange={(e) => set("name", e.target.value)} error={errors.name} placeholder="Priya Patel" />
            <Input label="Email" type="email" value={f.email} onChange={(e) => set("email", e.target.value)} error={errors.email} placeholder="priya@college.edu" />
            <Input label="Password" type="password" value={f.password} onChange={(e) => set("password", e.target.value)} error={errors.password} hint="At least 8 characters" />
            <div className="grid gap-4 sm:grid-cols-2">
              <Select label="Department" value={f.department} onChange={(e) => set("department", e.target.value)}><option value="">Select</option>{DEPARTMENTS.map((d) => <option key={d}>{d}</option>)}</Select>
              <Input label="Roll number" value={f.rollNo} onChange={(e) => set("rollNo", e.target.value)} error={errors.rollNo} placeholder="220160116xxx" inputMode="numeric" />
            </div>
            <div>
              <p className="label">Interests</p>
              <div className="flex flex-wrap gap-2">{CATEGORIES.map((c) => { const on = interests.includes(c); return <button type="button" key={c} aria-pressed={on} onClick={() => { setInterests(on ? interests.filter((i) => i !== c) : [...interests, c]); setErrors((e) => ({ ...e, interests: "" })); }} className={cx("rounded-full border px-3 py-1.5 text-xs font-medium transition", on ? "border-brand-600 bg-brand-700 text-white" : "border-slate-200 text-slate-600 hover:bg-brand-50")}>{c}</button>; })}</div>
              {errors.interests && <p className="mt-1 text-xs font-medium text-red-600">{errors.interests}</p>}
            </div>
            <Button type="submit" loading={busy} className="w-full" icon={<UserPlus className="size-4" />}>Create account</Button>
          </form>
        </Card>
        <p className="text-center text-sm text-slate-500">Already registered? <Link href="/login" className="font-semibold text-brand-700 hover:underline">Sign in</Link></p>
      </div>
    </div>
  );
}
