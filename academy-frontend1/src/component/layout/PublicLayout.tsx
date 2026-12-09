
import { Outlet, Link } from "react-router-dom";
import Navbar from "@/component/Navbar";
import { useAcademyInfo, useCourses } from "@/features/public/api";

export default function PublicLayout() {
  const infoQuery = useAcademyInfo();
  const coursesQuery = useCourses();

  const info = infoQuery.data;
  const courses = coursesQuery.data ?? [];

  const academyName = info?.academy_name ?? "Academy";

  const contactItems = [
    {
      label: "Phone",
      value: info?.phone,
      href: info?.phone
        ? `tel:${info.phone.replace(/[^\d+]/g, "")}`
        : undefined,
    },
    {
      label: "Email",
      value: info?.email,
      href: info?.email ? `mailto:${info.email}` : undefined,
    },
    {
      label: "Address",
      value: info?.address,
    },
    {
      label: "Opening Hours",
      value: info?.opening_hours,
    },
  ].filter((item) => item.value?.trim());

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <Navbar />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <Outlet />
      </main>

      <footer className="border-t border-slate-800 bg-slate-950 text-slate-300">
        <div className="mx-auto grid max-w-6xl gap-10 px-6 py-12 sm:grid-cols-2 lg:grid-cols-4">

          {/* Academy Information */}
          <div>
            <h2 className="mb-3 text-xl font-bold text-white">
              {academyName}
            </h2>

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

          {/* Quick Links */}
          <div>
            <h3 className="mb-4 font-semibold text-white">
              Quick Links
            </h3>

            <ul className="space-y-3 text-sm">
              <li>
                <Link to="/" className="transition hover:text-white">
                  Home
                </Link>
              </li>
              <li>
                <Link to="/about" className="transition hover:text-white">
                  About Us
                </Link>
              </li>
              <li>
                <Link to="/courses" className="transition hover:text-white">
                  Our Courses
                </Link>
              </li>
              <li>
                <Link to="/contact" className="transition hover:text-white">
                  Contact
                </Link>
              </li>
            </ul>
          </div>

          {/* Courses */}
          <div>
            <h3 className="mb-4 font-semibold text-white">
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
                      className="text-slate-400 transition hover:text-white"
                    >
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

          {/* Contact Information */}
          <div>
            <h3 className="mb-4 font-semibold text-white">
              Contact Us
            </h3>

            {contactItems.length > 0 ? (
              <ul className="space-y-4 text-sm">
                {contactItems.map((item) => (
                  <li key={item.label}>
                    <span className="mb-1 block text-xs text-slate-500">
                      {item.label}
                    </span>

                    {item.href ? (
                      <a
                        href={item.href}
                        className="break-words text-slate-400 transition hover:text-white"
                      >
                        {item.value}
                      </a>
                    ) : (
                      <span className="whitespace-pre-line text-slate-400">
                        {item.value}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-slate-500">
                Contact information will be available soon.
              </p>
            )}
          </div>
        </div>

        {/* Copyright */}
        <div className="border-t border-slate-800 px-6 py-5 text-center text-sm text-slate-500">
          © {new Date().getFullYear()} {academyName}. All rights reserved.
        </div>
      </footer>
    </div>
  );
}
