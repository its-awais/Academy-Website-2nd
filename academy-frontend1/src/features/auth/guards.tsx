import type { ReactNode } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "@/features/auth/AuthContext";
import { Spinner } from "@/component/common/Spinner";

/** UX guard only. The backend enforces every permission independently. */
export function ProtectedRoute() {
  const { user, isLoading } = useAuth();
  const location = useLocation();
  if (isLoading) return <Spinner label="Checking your session" />;
  if (!user) return <Navigate to="/staff/login" replace state={{ from: location.pathname }} />;
  if (user.must_change_password && location.pathname !== "/app/change-password")
    return <Navigate to="/app/change-password" replace />;
  return <Outlet />;
}

export function RequirePermission({ permission, children }: { permission: string; children: ReactNode }) {
  const { can } = useAuth();
  if (!can(permission))
    return (
      <div role="alert" className="rounded-lg border border-amber-300 bg-amber-50 p-6 text-amber-900">
        <h2 className="text-lg font-semibold">You don’t have access to this page</h2>
        <p className="mt-1 text-sm">Ask the Admin if you think you should.</p>
      </div>
    );
  return <>{children}</>;
}
