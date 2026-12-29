
import { useRef } from "react";
import { Outlet, Link } from "react-router-dom";
import {
  GraduationCap,
  Phone,
  Mail,
  MapPin,
  Clock,
  ChevronRight,
} from "lucide-react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import Navbar from "@/component/Navbar";
import { useAcademyInfo, useCourses } from "@/features/public/api";

gsap.registerPlugin(useGSAP, ScrollTrigger);

const quickLinks = [
  { to: "/", label: "Home" },
  { to: "/about", label: "About Us" },
  { to: "/courses", label: "Our Courses" },
  { to: "/contact", label: "Contact" },
];

const footerLinkClass =
  "group inline-flex items-center gap-2 text-slate-400 " +
  "transition-all duration-300 hover:translate-x-1 " +
  "hover:text-indigo-300 motion-reduce:transform-none";

export default function PublicLayout() {
  const footerRef = useRef<HTMLElement>(null);

  const infoQuery = useAcademyInfo();
  const coursesQuery = useCourses();

  const info = infoQuery.data;
  const courses = coursesQuery.data ?? [];

  const academyName = info?.academy_name ?? "Academy";

  const contactItems = [
    {
      label: "Phone",
      value: info?.phone,
      icon: Phone,
      href: info?.phone
        ? `tel:${info.phone.replace(/[^\d+]/g, "")}`
        : undefined,
    },
    {
      label: "Email",
      value: info?.email,
      icon: Mail,
      href: info?.email ? `mailto:${info.email}` : undefined,
    },
    {
      label: "Address",
      value: info?.address,
      icon: MapPin,
    },
    {
      label: "Opening Hours",
      value: info?.opening_hours,
      icon: Clock,
    },
  ].filter((item) => item.value?.trim());

  // Reveal footer columns as they enter the viewport.
  useGSAP(
    () => {
      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.from(".footer-column", {
          y: 32,
          opacity: 0,
          duration: 0.65,
          stagger: 0.12,
          ease: "power3.out",
          scrollTrigger: {
            trigger: footerRef.current,
            start: "top 95%",
            once: true,
          },
        });
      });

      return () => mm.revert();
    },
    { scope: footerRef }
  );

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <Navbar />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <Outlet />
      </main>

      <footer
        ref={footerRef}
        className="relative isolate overflow-hidden bg-slate-950
                   text-slate-300"
      >
        {/* Gradient top border */}
        <div
          aria-hidden="true"
          className="h-1 bg-gradient-to-r from-indigo-500
                     via-violet-500 to-cyan-400"
        />

        {/* Decorative background lighting */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24
                     -z-10 h-80 w-80 rounded-full
                     bg-indigo-600/15 blur-3xl"
        />

        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-32 -left-24
                     -z-10 h-80 w-80 rounded-full
                     bg-violet-600/10 blur-3xl"
        />

        <div className="mx-auto grid max-w-6xl gap-10 px-6 py-14
                        sm:grid-cols-2 lg:grid-cols-4">

          {/* Academy branding */}
          <div className="footer-column">
            <Link
              to="/"
              className="group mb-4 inline-flex items-center gap-3"
            >
              <span
                className="flex h-11 w-11 items-center justify-center
                           rounded-2xl bg-gradient-to-br from-indigo-600
                           to-violet-600 text-white shadow-lg
                           shadow-indigo-500/20 transition-transform
                           duration-300 group-hover:rotate-6
                           group-hover:scale-110 motion-reduce:transform-none"
              >
                <GraduationCap size={24} />
              </span>

              <h2
                className="text-xl font-bold tracking-tight text-white
                           transition-colors group-hover:text-indigo-300"
              >
                {academyName}
              </h2>
            </Link>

            {info?.tagline && (
              <p className="mb-3 text-sm font-medium text-indigo-400">
                {info.tagline}
              </p>
            )}

            <p className="text-sm leading-7 text-slate-400">
              {info?.about_text ||
                "Providing quality education and practical skills for a better future."}
            </p>
          </div>

          {/* Quick links */}
          <div className="footer-column">
            <h3 className="mb-5 text-base font-semibold text-white">
              Quick Links
            </h3>

            <ul className="space-y-3 text-sm">
              {quickLinks.map((link) => (
                <li key={link.to}>
                  <Link to={link.to} className={footerLinkClass}>
                    <ChevronRight
                      size={14}
                      className="text-indigo-400 opacity-0
                                 transition-opacity duration-300
                                 group-hover:opacity-100"
                    />
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Courses */}
          <div className="footer-column">
            <h3 className="mb-5 text-base font-semibold text-white">
              Our Courses
            </h3>

            {coursesQuery.isLoading ? (
              <p className="text-sm text-slate-500">
                Loading courses...
              </p>
            ) : courses.length > 0 ? (
              <ul className="space-y-3 text-sm">
                {courses.slice(0, 5).map((course) => (
                  <li key={course.slug}>
                    <Link
                      to={`/courses/${course.slug}`}
                      className={footerLinkClass}
                    >
                      <ChevronRight
                        size={14}
                        className="text-indigo-400 opacity-0
                                   transition-opacity duration-300
                                   group-hover:opacity-100"
                      />
                      {course.name}
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-slate-500">
                Courses will be available soon.
              </p>
            )}
          </div>

          {/* Contact information */}
          <div className="footer-column">
            <h3 className="mb-5 text-base font-semibold text-white">
              Contact Us
            </h3>

            {contactItems.length > 0 ? (
              <ul className="space-y-4 text-sm">
                {contactItems.map((item) => {
                  const Icon = item.icon;

                  return (
                    <li key={item.label} className="flex items-start gap-3">
                      <span
                        className="flex h-8 w-8 shrink-0 items-center
                                   justify-center rounded-lg bg-indigo-500/10
                                   text-indigo-400"
                      >
                        <Icon size={15} />
                      </span>

                      <div className="min-w-0">
                        <span className="mb-1 block text-xs text-slate-500">
                          {item.label}
                        </span>

                        {item.href ? (
                          <a
                            href={item.href}
                            className="break-words text-slate-400
                                       transition-colors duration-300
                                       hover:text-indigo-300"
                          >
                            {item.value}
                          </a>
                        ) : (
                          <span className="whitespace-pre-line text-slate-400">
                            {item.value}
                          </span>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-sm text-slate-500">
                Contact information will be available soon.
              </p>
            )}
          </div>
        </div>

        {/* Copyright */}
        <div className="border-t border-slate-800 px-6 py-5
                        text-center text-sm text-slate-500">
          © {new Date().getFullYear()} {academyName}. All rights reserved.
        </div>
      </footer>
    </div>
  );
}
