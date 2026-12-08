import { useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { Menu, X } from "lucide-react";
import { useAcademyInfo } from "@/features/public/api";

const links = [
  { to: "/", label: "Home" }, { to: "/about", label: "About" }, { to: "/courses", label: "Courses" },
  { to: "/contact", label: "Contact" }, { to: "/staff/login", label: "Staff login" }, { to: "/admin/login", label: "Admin login" },
];

/** Public-site navigation (keeps the original responsive hamburger pattern). */
const Navbar = () => {
  const [open, setOpen] = useState(false);
  const name = useAcademyInfo().data?.academy_name ?? "Academy";
  const cls = ({ isActive }: { isActive: boolean }) => (isActive ? "text-indigo-800" : "text-slate-600 hover:text-slate-900");
  return (
    <nav className="border-b border-slate-200 bg-white" aria-label="Main">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
        <Link to="/" className="font-semibold text-indigo-800">{name}</Link>
        <button type="button" className="md:hidden" aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? <X size={26} /> : <Menu size={26} />}
        </button>
        <ul className="hidden gap-5 text-sm font-medium md:flex">
          {links.map((l) => <li key={l.to}><NavLink to={l.to} end={l.to === "/"} className={cls}>{l.label}</NavLink></li>)}
        </ul>
      </div>
      {open && (
        <ul className="grid gap-3 border-t border-slate-100 px-4 py-3 text-sm font-medium md:hidden">
          {links.map((l) => <li key={l.to}><NavLink to={l.to} end={l.to === "/"} className={cls} onClick={() => setOpen(false)}>{l.label}</NavLink></li>)}
        </ul>
      )}
    </nav>
  );
};
export default Navbar;
