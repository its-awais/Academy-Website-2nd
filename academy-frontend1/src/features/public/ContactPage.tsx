import { useAcademyInfo } from "@/features/public/api";
import { QueryState } from "@/component/common/QueryState";

const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);

export default function ContactPage() {
  const info = useAcademyInfo();
  const d = info.data;
  const rows = d ? [
    { label: "Address", value: d.address },
    { label: "Phone", value: d.phone, href: d.phone ? `tel:${d.phone.replace(/[^\d+]/g, "")}` : undefined },
    { label: "Email", value: d.email, href: isEmail(d.email) ? `mailto:${d.email}` : undefined },
    { label: "Opening hours", value: d.opening_hours },
  ].filter((r) => r.value) : [];
  return (
    <div className="max-w-xl py-12">
      <h1 className="text-3xl font-semibold">Contact</h1>
      <QueryState isLoading={info.isLoading} isError={info.isError} onRetry={() => info.refetch()} label="Loading" />
      {d && rows.length === 0 && <p className="mt-4 text-slate-600">Our contact details will be added here soon.</p>}
      {rows.length > 0 && (
        <dl className="mt-6 grid gap-4 rounded-xl border border-slate-200 bg-white p-6">
          {rows.map((r) => (
            <div key={r.label}>
              <dt className="text-sm text-slate-500">{r.label}</dt>
              <dd className="mt-0.5 whitespace-pre-line font-medium">{r.href ? <a className="text-indigo-700 hover:underline" href={r.href}>{r.value}</a> : r.value}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}
