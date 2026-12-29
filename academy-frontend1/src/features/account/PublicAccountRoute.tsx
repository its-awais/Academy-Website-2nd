import { Navigate, NavLink, Outlet, useLocation } from "react-router-dom";
import { Spinner } from "@/component/common/Spinner";
import { Button } from "@/component/ui/button";
import { errorMessage, useAccount, useLogout } from "@/features/public-auth/api";

const LINKS = [["/account", "Overview"], ["/account/profile", "Profile"], ["/account/enrollments", "My enrollments"]];

/** UX guard only. The backend checks the public session on every request. */
export default function PublicAccountRoute() {
  const account = useAccount();
  const logout = useLogout();
  const { pathname, search } = useLocation();

  if (account.isLoading) return <Spinner label="Checking your session" />;
  if (account.isError) return <p role="alert" className="p-6 text-red-700">{errorMessage(account.error)}</p>;
  if (!account.data) return <Navigate to="/login" replace state={{ from: pathname + search }} />;

  return (
    <div className="mx-auto max-w-2xl">
      <nav aria-label="Account" className="flex flex-wrap items-center gap-1 border-b border-slate-200 pb-3">
        {LINKS.map(([to, label]) => (
          <NavLink key={to} to={to} end className={({ isActive }) =>
            `rounded-md px-3 py-2 text-sm font-medium ${isActive ? "bg-indigo-100 text-indigo-800" : "text-slate-700 hover:bg-slate-100"}`}>
            {label}
          </NavLink>
        ))}
        <Button variant="outline" className="ml-auto" disabled={logout.isPending} onClick={() => logout.mutate()}>Log out</Button>
      </nav>
      {logout.isError && <p role="alert" className="mt-3 text-sm text-red-700">{errorMessage(logout.error)}</p>}
      <div className="py-6"><Outlet /></div>
    </div>
  );
}
