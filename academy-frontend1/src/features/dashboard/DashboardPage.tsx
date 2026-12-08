import { useAuth } from "@/features/auth/AuthContext";

export default function DashboardPage() {
  const { user, permissions } = useAuth();
  if (!user) return null;
  return (
    <div>
      <h1 className="text-2xl font-semibold">Welcome, {user.full_name}</h1>
      <p className="mt-1 text-slate-600">You are signed in as {user.role === "admin" ? "the Admin" : "a Subadmin"}.</p>
      <div className="mt-6 rounded-lg border border-slate-200 bg-white p-5">
        <h2 className="font-medium">Your access</h2>
        <p className="mt-1 text-sm text-slate-600">{permissions.length} permissions are granted to your role.</p>
      </div>
      <p className="mt-6 text-sm text-slate-500">Students, attendance, fees and reports will appear here as those modules are built. Statistics are only shown once they can be read from the database.</p>
    </div>
  );
}
