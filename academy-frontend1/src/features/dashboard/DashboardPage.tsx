
import { useAuth } from "@/features/auth/AuthContext";
import { useDashboard } from "@/features/dashboard/api";
import MonthlyPaymentsChart from "@/component/MonthlyPaymentsChart";

// Formats monetary values in Pakistani Rupees.
function formatCurrency(value: string): string {
  return new Intl.NumberFormat("en-PK", {
    style: "currency",
    currency: "PKR",
    maximumFractionDigits: 2,
  }).format(Number(value));
}

// Displays one dashboard statistic.
function StatCard({
  title,
  value,
  description,
}: {
  title: string;
  value: string | number;
  description: string;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <p className="text-sm font-medium text-slate-500">{title}</p>
      <p className="mt-2 text-2xl font-semibold text-slate-900">
        {value}
      </p>
      <p className="mt-1 text-sm text-slate-500">{description}</p>
    </div>
  );
}

// Displays dashboard statistics available to the authenticated user.
export default function DashboardPage() {
  const { user, permissions } = useAuth();
  const { data, isLoading, isError, error, refetch } = useDashboard();

  if (!user) return null;

  if (isLoading) {
    return (
      <p className="text-slate-500">
        Loading dashboard statistics...
      </p>
    );
  }

  if (isError) {
    return (
      <div className="rounded-lg border border-red-200 bg-white p-5">
        <p className="font-medium text-red-600">
          Failed to load dashboard statistics.
        </p>

        <p className="mt-1 text-sm text-slate-600">
          {error instanceof Error
            ? error.message
            : "An unexpected error occurred."}
        </p>

        <button
          type="button"
          onClick={() => refetch()}
          className="mt-3 rounded-md bg-slate-900 px-4 py-2 text-sm text-white hover:bg-slate-700"
        >
          Try again
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Dashboard heading */}
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">
          Welcome, {user.full_name}
        </h1>

        <p className="mt-1 text-slate-600">
          You are signed in as{" "}
          {user.role === "admin" ? "the Admin" : "a Subadmin"}.
        </p>
      </div>

      {/* Statistics overview */}
      <section>
        <h2 className="mb-4 text-lg font-semibold text-slate-900">
          Overview
        </h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {data?.active_students !== undefined && (
            <StatCard
              title="Active Students"
              value={data.active_students}
              description="Currently active students"
            />
          )}

          {data?.active_courses !== undefined && (
            <StatCard
              title="Active Courses"
              value={data.active_courses}
              description="Currently active courses"
            />
          )}

          {data?.active_enrollments !== undefined && (
            <StatCard
              title="Active Enrollments"
              value={data.active_enrollments}
              description="Currently active enrollments"
            />
          )}

          {data?.total_payments_collected !== undefined && (
            <StatCard
              title="Payments Collected"
              value={formatCurrency(data.total_payments_collected)}
              description="Total recorded payments"
            />
          )}

          {data?.outstanding_balance !== undefined && (
            <StatCard
              title="Outstanding Balance"
              value={formatCurrency(data.outstanding_balance)}
              description="Remaining fees from non-cancelled enrollments"
            />
          )}
        </div>
      </section>

      {/* Monthly payments chart */}
      {data?.total_payments_collected !== undefined && (
        <section>
          <MonthlyPaymentsChart data={data.monthly_payments ?? []} />
        </section>
      )}

      {/* Today's attendance */}
      {data?.today_attendance && (
        <section>
          <h2 className="mb-4 text-lg font-semibold text-slate-900">
            Today's Attendance
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <StatCard
              title="Present"
              value={data.today_attendance.present}
              description="Students marked present"
            />

            <StatCard
              title="Absent"
              value={data.today_attendance.absent}
              description="Students marked absent"
            />

            <StatCard
              title="Leave"
              value={data.today_attendance.leave}
              description="Students marked on leave"
            />
          </div>
        </section>
      )}

      {/* User permissions */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="font-medium text-slate-900">
          Your access
        </h2>

        <p className="mt-1 text-sm text-slate-600">
          {permissions.length} permissions are granted to your role.
        </p>
      </section>
    </div>
  );
}
