import { useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import { LayoutDashboard, LogOut, Menu, Users, X, KeyRound, Settings, type LucideIcon } from "lucide-react";
import { useAuth } from "@/features/auth/AuthContext";
import { Button } from "@/component/ui/button";

interface NavItem { to: string; label: string; icon: LucideIcon; permission?: string }
// Each later phase adds its entries here, always with the permission that gates them.
const NAV: NavItem[] = [
  { to: "/app", label: "Dashboard", icon: LayoutDashboard },
  { to: "/app/users", label: "Staff accounts", icon: Users, permission: "users:manage" },
  { to: "/app/settings", label: "Academy settings", icon: Settings, permission: "settings:manage" },
  { to: "/app/change-password", label: "Change password", icon: KeyRound },
];
const TITLES: Record<string, string> = { "/app": "Dashboard", "/app/users": "Staff accounts", "/app/settings": "Academy settings", "/app/change-password": "Change password" };

export default function DashboardLayout() {
  const { user, can, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const locked = user?.must_change_password;
  const items = NAV.filter((n) => (!n.permission || can(n.permission)) && (!locked || n.to === "/app/change-password"));

  const sidebar = (
    <nav aria-label="Dashboard" className="grid gap-1 p-3">
      {items.map(({ to, label, icon: Icon }) => (
        <NavLink key={to} to={to} end onClick={() => setOpen(false)}
          className={({ isActive }) => `flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium ${isActive ? "bg-indigo-50 text-indigo-800" : "text-slate-700 hover:bg-slate-100"}`}>
          <Icon size={18} aria-hidden /> {label}
        </NavLink>
      ))}
    </nav>
  );

  return (
    <div className="flex min-h-full">
      <aside className="hidden w-60 shrink-0 border-r border-slate-200 bg-white md:block">
        <div className="border-b border-slate-100 p-4 font-semibold text-indigo-800">Academy</div>
        {sidebar}
      </aside>
      <AnimatePresence>
        {open && (
          <motion.div className="fixed inset-0 z-40 bg-slate-900/40 md:hidden" onClick={() => setOpen(false)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.aside className="h-full w-64 bg-white" onClick={(e) => e.stopPropagation()} initial={{ x: -260 }} animate={{ x: 0 }} exit={{ x: -260 }}>
              <div className="border-b border-slate-100 p-4 font-semibold text-indigo-800">Academy</div>
              {sidebar}
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3">
          <div className="flex items-center gap-3">
            <button type="button" className="md:hidden" aria-label={open ? "Close menu" : "Open menu"} onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</button>
            <nav aria-label="Breadcrumb" className="text-sm text-slate-500">
              <Link to="/app" className="hover:underline">Home</Link>
              {pathname !== "/app" && <> / <span className="text-slate-800">{TITLES[pathname] ?? "Page"}</span></>}
            </nav>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <span className="hidden text-right sm:block"><span className="block font-medium">{user?.full_name}</span><span className="block text-xs capitalize text-slate-500">{user?.role}</span></span>
            <Button variant="outline" onClick={async () => { const portal = user?.role === "admin" ? "/admin/login" : "/staff/login"; await logout(); navigate(portal, { replace: true }); }}><LogOut size={16} className="mr-2" aria-hidden />Log out</Button>
          </div>
        </header>
        <main className="flex-1 p-4 md:p-8">
          <AnimatePresence mode="wait">
            <motion.div key={pathname} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.15 }}><Outlet /></motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}
