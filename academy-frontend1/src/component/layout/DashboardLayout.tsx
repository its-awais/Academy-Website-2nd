
import { useState } from "react";
import {
  Link,
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import {
  LayoutDashboard,
  LogOut,
  Menu,
  Users,
  X,
  KeyRound,
  Settings,
  GraduationCap,
  ClipboardList,
  Receipt,
  BookOpen,
  CalendarCheck,
  ChevronRight,
  type LucideIcon,
} from "lucide-react";

import { useAuth } from "@/features/auth/AuthContext";
import { Button } from "@/component/ui/button";

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  permission?: string;
}

// Defines dashboard navigation and required permissions.
const NAV: NavItem[] = [
  { to: "/app", label: "Dashboard", icon: LayoutDashboard },
  {
    to: "/app/users",
    label: "Staff accounts",
    icon: Users,
    permission: "users:manage",
  },
  {
    to: "/app/settings",
    label: "Academy settings",
    icon: Settings,
    permission: "settings:manage",
  },
  {
    to: "/app/change-password",
    label: "Change password",
    icon: KeyRound,
  },
  {
    to: "/app/students",
    label: "Students",
    icon: GraduationCap,
    permission: "students:view",
  },
  {
    to: "/app/courses",
    label: "Courses",
    icon: BookOpen,
    permission: "courses:view",
  },
  {
    to: "/app/enrollments",
    label: "Enrollments",
    icon: ClipboardList,
    permission: "enrollments:view",
  },
  {
    to: "/app/payments",
    label: "Payments",
    icon: Receipt,
    permission: "payments:view",
  },
  {
    to: "/app/attendance",
    label: "Attendance",
    icon: CalendarCheck,
    permission: "attendance:view",
  },
];

// Maps routes to breadcrumb titles.
const TITLES: Record<string, string> = {
  "/app": "Dashboard",
  "/app/users": "Staff accounts",
  "/app/students": "Students",
  "/app/settings": "Academy settings",
  "/app/change-password": "Change password",
  "/app/courses": "Courses",
  "/app/enrollments": "Enrollments",
  "/app/payments": "Payments",
  "/app/attendance": "Attendance",
};

// Displays the shared dashboard layout and permission-based navigation.
export default function DashboardLayout() {
  const { user, can, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);

  const locked = user?.must_change_password;

  const items = NAV.filter(
    (item) =>
      (!item.permission || can(item.permission)) &&
      (!locked || item.to === "/app/change-password"),
  );

  // Renders navigation links available to the authenticated user.
  const sidebar = (
    <nav aria-label="Dashboard" className="flex flex-col gap-1 px-3 py-5">
      <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-widest text-slate-400">
        Workspace
      </p>

      {items.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          end
          onClick={() => setOpen(false)}
          className={({ isActive }) =>
            `group flex items-center gap-3 rounded-xl px-3 py-3 text-[13px] font-medium transition-all duration-200 ${
              isActive
                ? "bg-indigo-50 text-indigo-700 shadow-sm"
                : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
            }`
          }
        >
          {({ isActive }) => (
            <>
              <Icon
                size={19}
                strokeWidth={isActive ? 2.3 : 1.8}
                className={
                  isActive
                    ? "text-indigo-600"
                    : "text-slate-400 group-hover:text-slate-600"
                }
              />

              <span className="flex-1">{label}</span>

              {isActive && (
                <ChevronRight size={15} className="text-indigo-500" />
              )}
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );

  return (
    <div className="flex min-h-screen bg-[#f8fafc] font-sans text-slate-900 antialiased">
      {/* Desktop sidebar */}
      <aside className="hidden w-[260px] shrink-0 border-r border-slate-200/80 bg-white md:flex md:flex-col">
        <div className="flex h-[76px] items-center gap-3 border-b border-slate-100 px-6">
          <div className="flex size-10 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm shadow-indigo-200">
            <GraduationCap size={24} strokeWidth={2} />
          </div>

          <div>
            <h1 className="text-base font-bold tracking-tight text-slate-900">
              Academy
            </h1>
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400">
              Management System
            </p>
          </div>
        </div>

        {sidebar}

        <div className="mt-auto border-t border-slate-100 p-4">
          <div className="rounded-xl bg-slate-50 p-3">
            <p className="text-xs font-semibold text-slate-700">
              Academy Workspace
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
              Manage your academy operations in one place.
            </p>
          </div>
        </div>
      </aside>

      {/* Mobile sidebar */}
      <AnimatePresence>
        {open && (
          <motion.div
            className="fixed inset-0 z-40 bg-slate-950/40 backdrop-blur-[2px] md:hidden"
            onClick={() => setOpen(false)}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.aside
              className="flex h-full w-[280px] flex-col bg-white shadow-2xl"
              onClick={(event) => event.stopPropagation()}
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: "spring", damping: 25, stiffness: 250 }}
            >
              <div className="flex h-[76px] items-center justify-between border-b border-slate-100 px-5">
                <div className="flex items-center gap-3">
                  <div className="flex size-10 items-center justify-center rounded-xl bg-indigo-600 text-white">
                    <GraduationCap size={24} />
                  </div>
                  <span className="font-bold text-slate-900">Academy</span>
                </div>

                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
                  aria-label="Close menu"
                >
                  <X size={20} />
                </button>
              </div>

              {sidebar}
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main workspace */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top header */}
        <header className="sticky top-0 z-30 flex h-[76px] items-center justify-between gap-4 border-b border-slate-200/80 bg-white/95 px-4 backdrop-blur-md sm:px-6 lg:px-9">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              className="rounded-xl p-2 text-slate-600 transition hover:bg-slate-100 md:hidden"
              aria-label={open ? "Close menu" : "Open menu"}
              onClick={() => setOpen(!open)}
            >
              {open ? <X size={21} /> : <Menu size={21} />}
            </button>

            <div className="min-w-0">
              <nav
                aria-label="Breadcrumb"
                className="flex items-center gap-2 truncate text-xs text-slate-400"
              >
                <Link to="/app" className="transition hover:text-indigo-600">
                  Workspace
                </Link>

                {pathname !== "/app" && (
                  <>
                    <ChevronRight size={13} />
                    <span className="truncate text-slate-600">
                      {TITLES[pathname] ?? "Page"}
                    </span>
                  </>
                )}
              </nav>

              <h2 className="mt-1 truncate text-sm font-semibold tracking-tight text-slate-800">
                {TITLES[pathname] ?? "Dashboard"}
              </h2>
            </div>
          </div>

          {/* User profile and logout */}
          <div className="flex shrink-0 items-center gap-3 sm:gap-5">
            <div className="hidden items-center gap-3 sm:flex">
              <div className="flex size-9 items-center justify-center rounded-full bg-indigo-100 text-sm font-bold uppercase text-indigo-700">
                {user?.full_name?.charAt(0) ?? "U"}
              </div>

              <div className="hidden text-left md:block">
                <p className="max-w-40 truncate text-sm font-semibold text-slate-800">
                  {user?.full_name}
                </p>
                <p className="text-[11px] capitalize text-slate-500">
                  {user?.role}
                </p>
              </div>
            </div>

            <div className="h-8 w-px bg-slate-200" />

            <Button
              variant="outline"
              onClick={async () => {
                const portal =
                  user?.role === "admin"
                    ? "/admin/login"
                    : "/staff/login";

                await logout();
                navigate(portal, { replace: true });
              }}
              className="h-9 rounded-lg border-slate-200 px-3 text-xs font-semibold text-slate-600 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
            >
              <LogOut size={15} className="mr-2" aria-hidden />
              <span className="hidden sm:inline">Log out</span>
            </Button>
          </div>
        </header>

        {/* Page content */}
        <main className="w-full flex-1 px-4 py-7 sm:px-6 lg:px-9 lg:py-9">
          <div className="mx-auto w-full max-w-7xl">
            <AnimatePresence mode="wait">
              <motion.div
                key={pathname}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, ease: "easeOut" }}
              >
                <Outlet />
              </motion.div>
            </AnimatePresence>
          </div>
        </main>
      </div>
    </div>
  );
}
