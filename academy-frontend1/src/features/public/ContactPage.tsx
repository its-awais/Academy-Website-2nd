
import { useAcademyInfo } from "@/features/public/api";
import { QueryState } from "@/component/common/QueryState";
import { MapPin, Phone, Mail, Clock } from "lucide-react";

const isEmail = (v: string) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);

export default function ContactPage() {
  const info = useAcademyInfo();
  const d = info.data;

  const rows = d
    ? [
        {
          label: "Address",
          value: d.address,
          icon: MapPin,
          color: "bg-blue-50 text-blue-600",
        },
        {
          label: "Phone",
          value: d.phone,
          href: d.phone
            ? `tel:${d.phone.replace(/[^\d+]/g, "")}`
            : undefined,
          icon: Phone,
          color: "bg-green-50 text-green-600",
        },
        {
          label: "Email",
          value: d.email,
          href: isEmail(d.email) ? `mailto:${d.email}` : undefined,
          icon: Mail,
          color: "bg-purple-50 text-purple-600",
        },
        {
          label: "Opening Hours",
          value: d.opening_hours,
          icon: Clock,
          color: "bg-orange-50 text-orange-600",
        },
      ].filter((r) => r.value?.trim())
    : [];

  return (
    <section className="overflow-hidden py-12 sm:py-16">

      {/* Heading */}
      <div className="mx-auto mb-12 max-w-2xl animate-[fadeInUp_0.7s_ease-out_both] text-center">
        <span className="inline-block rounded-full bg-indigo-50 px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-indigo-700">
          Contact Us
        </span>

        <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
          Get in Touch With Us
        </h1>

        <p className="mt-4 text-sm leading-7 text-slate-600 sm:text-base">
          Have questions about our academy or courses?
          We'd love to hear from you. Reach out using the
          contact information below.
        </p>

        {d?.tagline && (
          <p className="mt-3 text-sm font-medium text-indigo-600">
            {d.tagline}
          </p>
        )}
      </div>

      {/* Loading and Error */}
      <QueryState
        isLoading={info.isLoading}
        isError={info.isError}
        onRetry={() => info.refetch()}
        label="Contact information"
      />

      {/* Academy Information */}
      {d && (
        <>
          <div className="mx-auto mb-10 max-w-2xl animate-[fadeInUp_0.7s_ease-out_0.15s_both] text-center">
            <h2 className="text-xl font-bold text-slate-900">
              {d.academy_name}
            </h2>

            {d.about_text && (
              <p className="mt-3 text-sm leading-7 text-slate-600">
                {d.about_text}
              </p>
            )}
          </div>

          {/* Contact Cards */}
          {rows.length > 0 ? (
            <div className="mx-auto grid max-w-5xl gap-5 sm:grid-cols-2">
              {rows.map((r, index) => {
                const Icon = r.icon;

                return (
                  <div
                    key={r.label}
                    style={{ animationDelay: `${index * 120}ms` }}
                    className="group flex animate-[fadeInUp_0.6s_ease-out_both] items-start gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-all duration-300 ease-out hover:-translate-y-2 hover:border-indigo-200 hover:shadow-xl hover:shadow-indigo-100/50 motion-reduce:animate-none motion-reduce:transition-none"
                  >
                    {/* Icon */}
                    <div
                      className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${r.color} transition-all duration-300 group-hover:scale-110 group-hover:rotate-3`}
                    >
                      <Icon size={22} />
                    </div>

                    {/* Details */}
                    <div className="min-w-0 flex-1">
                      <h3 className="mb-2 text-sm font-semibold text-slate-500 transition-colors duration-300 group-hover:text-indigo-600">
                        {r.label}
                      </h3>

                      {r.href ? (
                        <a
                          href={r.href}
                          className="break-words text-sm font-semibold leading-6 text-slate-800 transition-colors duration-300 hover:text-indigo-600"
                        >
                          {r.value}
                        </a>
                      ) : (
                        <p className="whitespace-pre-line break-words text-sm font-semibold leading-6 text-slate-800">
                          {r.value}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="mx-auto max-w-xl animate-[fadeInUp_0.6s_ease-out_both] rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
              <p className="text-sm leading-7 text-slate-600">
                Our contact details will be added here soon.
              </p>
            </div>
          )}
        </>
      )}
    </section>
  );
}
