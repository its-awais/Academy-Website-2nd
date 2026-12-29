
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { Spinner } from "@/component/common/Spinner";
import { useAccount } from "@/features/public-auth/api";

export default function PublicRequireAuth() {
  const account = useAccount();
  const location = useLocation();

  if (account.isLoading) {
    return <Spinner label="Checking your session" />;
  }

  if (account.isError) {
    return (
      <div className="mx-auto max-w-xl p-10 text-center">
        <p role="alert" className="mb-4 text-red-700">
          Unable to verify your account. Please try again.
        </p>
        <button
          type="button"
          onClick={() => account.refetch()}
          className="rounded-md bg-indigo-600 px-4 py-2 text-white hover:bg-indigo-700"
        >
          Try again
        </button>
      </div>
    );
  }

  if (!account.data) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: location.pathname + location.search }}
      />
    );
  }

  return <Outlet />;
}
