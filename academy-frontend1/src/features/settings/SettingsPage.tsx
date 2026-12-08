import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { api, ApiError } from "@/lib/api";
import type { AcademyInfo } from "@/types/api";
import { Button } from "@/component/ui/button";
import { Field, TextAreaField } from "@/component/ui/field";
import { QueryState } from "@/component/common/QueryState";

const schema = z.object({
  academy_name: z.string().trim().min(1, "Enter the academy name").max(120),
  tagline: z.string().max(200),
  about_text: z.string().max(5000, "Keep this under 5000 characters"),
  address: z.string().max(500),
  phone: z.string().max(60),
  email: z.string().max(255).refine((v) => v === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "Enter a valid email address"),
  opening_hours: z.string().max(300),
});
type Values = z.infer<typeof schema>;

export default function SettingsPage() {
  const qc = useQueryClient();
  const current = useQuery({ queryKey: ["settings-academy"], queryFn: () => api<AcademyInfo>("/settings/academy") });
  const save = useMutation({
    mutationFn: (v: Values) => api<AcademyInfo>("/settings/academy", { method: "PATCH", body: v }),
    onSuccess: (data) => {
      qc.setQueryData(["settings-academy"], data);
      qc.invalidateQueries({ queryKey: ["academy-info"] });  // refresh the public website
    },
  });
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const { register, handleSubmit, reset, formState: { errors, isDirty } } = useForm<Values>({ resolver: zodResolver(schema) });
  useEffect(() => { if (current.data) reset(current.data); }, [current.data, reset]);

  const onSubmit = async (v: Values) => {
    setMessage(null);
    try { await save.mutateAsync(v); setMessage({ ok: true, text: "Saved. The public website now shows these details." }); }
    catch (e) { setMessage({ ok: false, text: e instanceof ApiError ? e.message : "Could not save. Try again." }); }
  };

  return (
    <div className="max-w-xl">
      <h1 className="text-2xl font-semibold">Academy settings</h1>
      <p className="mt-1 text-sm text-slate-600">These details appear on the public website. Only the Admin can change them.</p>
      <QueryState isLoading={current.isLoading} isError={current.isError} onRetry={() => current.refetch()} label="Loading settings" />
      {current.data && (
        <form noValidate onSubmit={handleSubmit(onSubmit)} className="mt-6 grid gap-4">
          <Field label="Academy name" {...register("academy_name")} error={errors.academy_name?.message} />
          <Field label="Tagline" {...register("tagline")} error={errors.tagline?.message} />
          <TextAreaField label="About text (blank line = new paragraph)" {...register("about_text")} error={errors.about_text?.message} />
          <TextAreaField label="Address" rows={2} {...register("address")} error={errors.address?.message} />
          <Field label="Phone" {...register("phone")} error={errors.phone?.message} />
          <Field label="Email" type="email" {...register("email")} error={errors.email?.message} />
          <TextAreaField label="Opening hours" rows={2} {...register("opening_hours")} error={errors.opening_hours?.message} />
          {message && <p role={message.ok ? "status" : "alert"} className={`rounded-md p-3 text-sm ${message.ok ? "bg-green-50 text-green-800" : "bg-red-50 text-red-700"}`}>{message.text}</p>}
          <Button type="submit" disabled={save.isPending || !isDirty}>{save.isPending ? "Saving…" : "Save changes"}</Button>
        </form>
      )}
    </div>
  );
}
