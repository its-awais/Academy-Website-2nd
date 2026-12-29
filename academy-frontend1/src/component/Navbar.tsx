
import { useRef, useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { Menu, X, GraduationCap, ArrowRight } from "lucide-react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { useAcademyInfo } from "@/features/public/api";
import { useAccount } from "@/features/public-auth/api";

gsap.registerPlugin(useGSAP);

const primaryLinks = [
  { to: "/", label: "Home" },
  { to: "/about", label: "About" },
  { to: "/courses", label: "Courses" },
  { to: "/contact", label: "Contact" },
];

const Navbar = () => {
  const [open, setOpen] = useState(false);

  const navRef = useRef<HTMLElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuIconRef = useRef<HTMLSpanElement>(null);
  const closeIconRef = useRef<HTMLSpanElement>(null);

  const { data: info } = useAcademyInfo();
  const { data: account } = useAccount();

  const academyName = info?.academy_name ?? "Academy";

  const accountLink = account
    ? { to: "/account", label: "My account" }
    : { to: "/login", label: "Log in" };

  // Navbar entrance animation.
  useGSAP(
    () => {
      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const tl = gsap.timeline();

        tl.from(".nav-brand", {
          y: -16,
          opacity: 0,
          duration: 0.55,
          ease: "power3.out",
        })
          .from(
            ".desktop-nav-link",
            {
              y: -12,
              opacity: 0,
              duration: 0.4,
              stagger: 0.07,
              ease: "power2.out",
            },
            "-=0.3"
          )
          .from(
            ".nav-account",
            {
              scale: 0.92,
              opacity: 0,
              duration: 0.4,
              ease: "back.out(1.5)",
            },
            "-=0.25"
          );
      });

      return () => mm.revert();
    },
    { scope: navRef }
  );

  // Animate mobile menu opening and closing.
  useGSAP(
    () => {
      const menu = menuRef.current;
      const menuIcon = menuIconRef.current;
      const closeIcon = closeIconRef.current;

      if (!menu || !menuIcon || !closeIcon) return;

      const reducedMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches;

      const duration = reducedMotion ? 0 : 0.3;

      gsap.to(menu, {
        height: open ? "auto" : 0,
        opacity: open ? 1 : 0,
        duration,
        ease: "power2.inOut",
        overwrite: true,
      });

      gsap.to(menuIcon, {
        rotate: open ? 90 : 0,
        scale: open ? 0 : 1,
        opacity: open ? 0 : 1,
        duration,
        overwrite: true,
      });

      gsap.to(closeIcon, {
        rotate: open ? 0 : -90,
        scale: open ? 1 : 0,
        opacity: open ? 1 : 0,
        duration,
        overwrite: true,
      });

      if (open) {
        gsap.fromTo(
          ".mobile-nav-item",
          { y: reducedMotion ? 0 : 12, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: reducedMotion ? 0 : 0.3,
            stagger: reducedMotion ? 0 : 0.05,
            delay: reducedMotion ? 0 : 0.08,
            ease: "power2.out",
            overwrite: true,
          }
        );
      }
    },
    { scope: navRef, dependencies: [open] }
  );

  const closeMenu = () => setOpen(false);

  const primaryClass = ({ isActive }: { isActive: boolean }) =>
    `group relative inline-flex items-center py-2 text-sm font-semibold
     transition-colors duration-300 ${
       isActive
         ? "text-indigo-700"
         : "text-slate-600 hover:text-indigo-700"
     }`;

  const accountClass =
    "group inline-flex items-center justify-center gap-2 rounded-xl " +
    "bg-gradient-to-r from-indigo-600 to-violet-600 " +
    "font-semibold text-white shadow-md shadow-indigo-500/20 " +
    "transition-all duration-300 hover:-translate-y-0.5 " +
    "hover:shadow-lg hover:shadow-indigo-500/35 " +
    "focus-visible:outline-none focus-visible:ring-2 " +
    "focus-visible:ring-indigo-500 focus-visible:ring-offset-2 " +
    "motion-reduce:transform-none";

  return (
    <nav
      ref={navRef}
      className="sticky top-0 z-50 border-b border-indigo-100/70
                 bg-white/90 shadow-sm backdrop-blur-xl"
      aria-label="Main navigation"
    >
      <div className="mx-auto flex max-w-7xl items-center
                      justify-between px-4 py-3 sm:px-6 lg:px-8">

        {/* Academy branding */}
        <Link
          to="/"
          onClick={closeMenu}
          className="nav-brand group flex min-w-0 items-center gap-3"
        >
          <span
            className="flex h-11 w-11 shrink-0 items-center
                       justify-center rounded-2xl
                       bg-gradient-to-br from-indigo-600 to-violet-600
                       text-white shadow-lg shadow-indigo-500/25
                       transition-transform duration-300
                       group-hover:rotate-6 group-hover:scale-110
                       motion-reduce:transform-none"
          >
            <GraduationCap size={25} strokeWidth={1.8} />
          </span>

          <span
            className="truncate text-lg font-bold tracking-tight
                       text-slate-900 transition-colors duration-300
                       group-hover:text-indigo-700 sm:text-xl"
          >
            {academyName}
          </span>
        </Link>

        {/* Desktop navigation */}
        <div className="hidden items-center gap-8 lg:flex">
          <ul className="flex items-center gap-7">
            {primaryLinks.map((link) => (
              <li key={link.to} className="desktop-nav-link">
                <NavLink
                  to={link.to}
                  end={link.to === "/"}
                  className={primaryClass}
                >
                  {({ isActive }) => (
                    <>
                      {link.label}

                      <span
                        className={`absolute -bottom-1 left-0 h-0.5
                          w-full origin-left rounded-full
                          bg-gradient-to-r from-indigo-600 to-violet-500
                          transition-transform duration-300
                          ${
                            isActive
                              ? "scale-x-100"
                              : "scale-x-0 group-hover:scale-x-100"
                          }`}
                      />
                    </>
                  )}
                </NavLink>
              </li>
            ))}
          </ul>

          {/* Public account */}
          <div className="nav-account border-l border-slate-200 pl-6">
            <Link
              to={accountLink.to}
              className={`${accountClass} px-5 py-2.5 text-sm`}
            >
              {accountLink.label}

              <ArrowRight
                size={16}
                className="transition-transform duration-300
                           group-hover:translate-x-1"
              />
            </Link>
          </div>
        </div>

        {/* Animated mobile menu button */}
        <button
          type="button"
          className="relative flex h-11 w-11 items-center justify-center
                     rounded-xl border border-slate-200 bg-white
                     text-slate-700 transition-colors
                     hover:border-indigo-200 hover:bg-indigo-50
                     hover:text-indigo-700 focus-visible:outline-none
                     focus-visible:ring-2 focus-visible:ring-indigo-600
                     lg:hidden"
          aria-label={open ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={open}
          aria-controls="mobile-navigation"
          onClick={() => setOpen((previous) => !previous)}
        >
          <span ref={menuIconRef} className="absolute">
            <Menu size={23} />
          </span>

          <span
            ref={closeIconRef}
            className="absolute scale-0 -rotate-90 opacity-0"
          >
            <X size={23} />
          </span>
        </button>
      </div>

      {/* Animated mobile navigation */}
      <div
        ref={menuRef}
        id="mobile-navigation"
        className="h-0 overflow-hidden bg-white opacity-0 lg:hidden"
        aria-hidden={!open}
        inert={!open}
      >
        <div className="mx-auto max-w-7xl space-y-4 border-t
                        border-slate-100 px-4 py-4 sm:px-6">
          <ul className="space-y-1">
            {primaryLinks.map((link) => (
              <li key={link.to} className="mobile-nav-item">
                <NavLink
                  to={link.to}
                  end={link.to === "/"}
                  onClick={closeMenu}
                  className={({ isActive }) =>
                    `flex items-center justify-between rounded-xl
                     px-4 py-3 text-sm font-semibold
                     transition-colors duration-300 ${
                       isActive
                         ? "bg-indigo-50 text-indigo-700"
                         : "text-slate-700 hover:bg-slate-50 hover:text-indigo-700"
                     }`
                  }
                >
                  {link.label}
                  <ArrowRight size={15} className="opacity-50" />
                </NavLink>
              </li>
            ))}
          </ul>

          <div className="mobile-nav-item border-t border-slate-100 pt-4">
            <Link
              to={accountLink.to}
              onClick={closeMenu}
              className={`${accountClass} w-full px-4 py-3 text-sm`}
            >
              {accountLink.label}
              <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
