"use client";
import { useEffect, useState } from "react";
import { Save } from "lucide-react";
import { useAuth, useToast } from "@/components/providers";
import { Button, Card, cx, Input, PageHeader, Select, Textarea } from "@/components/ui/kit";
import { api, ApiError } from "@/lib/client";
import { CATEGORIES, DEPARTMENTS } from "@/lib/taxonomy";

type Form = { name: string; rollNo: string; department: string; semester: string; phone: string; bio: string; interests: string[] };

export default function Profile() {
  const { user, refresh } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState<Form | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (user && !form) setForm({ name: user.name, rollNo: user.rollNo ?? "", department: user.department ?? "", semester: user.semester ? String(user.semester) : "", phone: user.phone ?? "", bio: user.bio ?? "", interests: user.interests });
  }, [user, form]);
  if (!form) return null;
  const set = (k: keyof Form, v: string) => {
    setForm({ ...form, [k]: v });
    setErrors((e) => ({ ...e, [k]: "" }));
  };
  const validate = () => {
    const e: Record<string, string> = {};
    if (form.name.trim().length < 2) e.name = "Name must be at least 2 characters";
    if (form.rollNo && !/^\d{12}$/.test(form.rollNo)) e.rollNo = "Roll number must be 12 digits (e.g. 220160116001)";
    if (form.phone && !/^[6-9]\d{9}$/.test(form.phone)) e.phone = "Enter a valid 10-digit mobile number";
    if (!form.interests.length) e.interests = "Pick at least one interest";
    if (form.bio.length > 300) e.bio = "Bio must be at most 300 characters";
    setErrors(e);
    return !Object.keys(e).length;
  };
  const save = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!validate()) return;
    setBusy(true);
    try {
      await api("/api/profile", { method: "PUT", body: { ...form, semester: form.semester || undefined } });
      await refresh();
      toast("success", "Profile saved", "Your recommendations will update instantly.");
    } catch (e) {
      if (e instanceof ApiError && e.details) setErrors(e.details);
      toast("error", "Could not save profile", e instanceof ApiError ? e.message : undefined);
    } finally {
      setBusy(false);
    }
  };
  const toggle = (c: string) => {
    setForm({ ...form, interests: form.interests.includes(c) ? form.interests.filter((i) => i !== c) : [...form.interests, c] });
    setErrors((e) => ({ ...e, interests: "" }));
  };
  return (
    <>
      <PageHeader eyebrow="Profile" title="Complete your profile" subtitle="Your department and interests power AI recommendations." />
      <form onSubmit={save} className="grid gap-6 lg:grid-cols-3">
        <Card className="space-y-4 p-5 sm:p-6 lg:col-span-2">
          <Input label="Full name" value={form.name} onChange={(e) => set("name", e.target.value)} error={errors.name} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Roll number" value={form.rollNo} onChange={(e) => set("rollNo", e.target.value)} error={errors.rollNo} placeholder="220160116001" inputMode="numeric" />
            <Select label="Department" value={form.department} onChange={(e) => set("department", e.target.value)} error={errors.department}><option value="">Select department</option>{DEPARTMENTS.map((d) => <option key={d}>{d}</option>)}</Select>
            <Select label="Semester" value={form.semester} onChange={(e) => set("semester", e.target.value)} error={errors.semester}><option value="">Select semester</option>{Array.from({ length: 8 }, (_, i) => <option key={i + 1} value={i + 1}>Semester {i + 1}</option>)}</Select>
            <Input label="Phone" value={form.phone} onChange={(e) => set("phone", e.target.value)} error={errors.phone} placeholder="98XXXXXXXX" inputMode="tel" />
          </div>
          <Textarea label="Bio" value={form.bio} onChange={(e) => set("bio", e.target.value)} error={errors.bio} hint={`${form.bio.length}/300`} placeholder="Tell clubs what you love building…" />
        </Card>
        <Card className="space-y-4 p-5 sm:p-6">
          <div>
            <p className="label">Interests</p>
            <p className="mb-3 text-xs text-slate-500">Select all that apply — used by the recommendation engine (40% weight).</p>
            <div className="flex flex-wrap gap-2">
              {CATEGORIES.map((c) => {
                const on = form.interests.includes(c);
                return <button type="button" key={c} onClick={() => toggle(c)} aria-pressed={on} className={cx("rounded-full border px-3 py-1.5 text-xs font-medium transition", on ? "border-brand-600 bg-brand-700 text-white" : "border-slate-200 bg-white text-slate-600 hover:border-brand-300 hover:bg-brand-50")}>{on && "✓ "}{c}</button>;
              })}
            </div>
            {errors.interests && <p className="mt-2 text-xs font-medium text-red-600">{errors.interests}</p>}
          </div>
          <Button type="submit" loading={busy} icon={<Save className="size-4" />} className="w-full">Save profile</Button>
        </Card>
      </form>
    </>
  );
}
