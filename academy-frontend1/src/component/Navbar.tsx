
import { useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { Menu, X, GraduationCap } from "lucide-react";
import { useAcademyInfo } from "@/features/public/api";

const primaryLinks = [
  { to: "/", label: "Home" },
  { to: "/about", label: "About" },
  { to: "/courses", label: "Courses" },
  { to: "/contact", label: "Contact" },
];

const portalLinks = [
  { to: "/staff/login", label: "Staff Login" },
  { to: "/admin/login", label: "Admin Login" },
];

const Navbar = () => {
  const [open, setOpen] = useState(false);

  const { data: info } = useAcademyInfo();
  const academyName = info?.academy_name ?? "Academy";

  const primaryClass = ({ isActive }: { isActive: boolean }) =>
    `relative py-2 text-sm font-medium transition-colors duration-200 ${
      isActive
        ? "text-indigo-700"
        : "text-slate-600 hover:text-indigo-700"
    }`;

  const portalClass = ({ isActive }: { isActive: boolean }) =>
    `rounded-lg px-4 py-2 text-sm font-semibold transition-all duration-200 ${
      isActive
        ? "bg-indigo-100 text-indigo-800"
        : "bg-slate-100 text-slate-700 hover:bg-indigo-50 hover:text-indigo-700"
    }`;

  const closeMenu = () => setOpen(false);

  return (
    <nav
      className="sticky top-0 z-50 border-b border-slate-200/80 bg-white/90 shadow-sm backdrop-blur-xl"
      aria-label="Main navigation"
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">

        {/* Academy Branding */}
        <Link
          to="/"
          onClick={closeMenu}
          className="group flex min-w-0 items-center gap-2.5"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-md shadow-indigo-600/20 transition-transform duration-300 group-hover:scale-105">
            <GraduationCap size={23} />
          </span>

          <span className="truncate text-lg font-bold tracking-tight text-slate-900 transition-colors group-hover:text-indigo-700 sm:text-xl">
            {academyName}
          </span>
        </Link>

        {/* Desktop Navigation */}
        <div className="hidden items-center gap-8 lg:flex">
          <ul className="flex items-center gap-7">
            {primaryLinks.map((link) => (
              <li key={link.to}>
                <NavLink
                  to={link.to}
                  end={link.to === "/"}
                  className={primaryClass}
                >
                  {({ isActive }) => (
                    <>
                      {link.label}
                      <span
                        className={`absolute -bottom-1 left-0 h-0.5 rounded-full bg-indigo-600 transition-all duration-300 ${
                          isActive ? "w-full" : "w-0"
                        }`}
                      />
                    </>
                  )}
                </NavLink>
              </li>
            ))}
          </ul>

          {/* Portal Links */}
          <div className="flex items-center gap-2 border-l border-slate-200 pl-6">
            {portalLinks.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                className={portalClass}
              >
                {link.label}
              </NavLink>
            ))}
          </div>
        </div>

        {/* Mobile Menu Button */}
        <button
          type="button"
          className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-700 transition-colors hover:bg-slate-100 hover:text-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 lg:hidden"
          aria-label={open ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={open}
          aria-controls="mobile-navigation"
          onClick={() => setOpen((previous) => !previous)}
        >
          {open ? <X size={24} /> : <Menu size={24} />}
        </button>
      </div>

      {/* Mobile Navigation */}
      <div
        id="mobile-navigation"
        className={`overflow-hidden border-t border-slate-100 bg-white transition-all duration-300 ease-in-out lg:hidden ${
          open
            ? "max-h-[420px] translate-y-0 opacity-100"
            : "pointer-events-none max-h-0 -translate-y-2 opacity-0"
        }`}
        aria-hidden={!open}
        inert={!open}
      >
        <div className="mx-auto max-w-7xl space-y-4 px-4 py-4 sm:px-6">

          {/* Main Links */}
          <ul className="space-y-1">
            {primaryLinks.map((link) => (
              <li key={link.to}>
                <NavLink
                  to={link.to}
                  end={link.to === "/"}
                  onClick={closeMenu}
                  className={({ isActive }) =>
                    `block rounded-lg px-4 py-3 text-sm font-medium transition-colors duration-200 ${
                      isActive
                        ? "bg-indigo-50 text-indigo-700"
                        : "text-slate-700 hover:bg-slate-50 hover:text-indigo-700"
                    }`
                  }
                >
                  {link.label}
                </NavLink>
              </li>
            ))}
          </ul>

          {/* Portal Links */}
          <div className="grid grid-cols-2 gap-3 border-t border-slate-100 pt-4">
            {portalLinks.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                onClick={closeMenu}
                className={({ isActive }) =>
                  `rounded-lg px-3 py-3 text-center text-sm font-semibold transition-colors duration-200 ${
                    isActive
                      ? "bg-indigo-100 text-indigo-800"
                      : "bg-slate-100 text-slate-700 hover:bg-indigo-50 hover:text-indigo-700"
                  }`
                }
              >
                {link.label}
              </NavLink>
            ))}
          </div>
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
