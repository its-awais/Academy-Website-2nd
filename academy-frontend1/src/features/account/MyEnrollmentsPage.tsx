import { Link } from "react-router-dom";
import { Spinner } from "@/component/common/Spinner";
import { errorMessage, useMyEnrollments } from "@/features/public-auth/api";

export default function MyEnrollmentsPage() {
  const enrollments = useMyEnrollments();
  return (
    <>
      <h1 className="text-2xl font-semibold">My enrollments</h1>
      {enrollments.isLoading ? <Spinner /> : enrollments.isError ? (
        <p role="alert" className="mt-3 text-red-700">{errorMessage(enrollments.error)}</p>
      ) : (
        <p className="mt-3 text-slate-600">
          No enrollments are linked to this account. If you already study with us,{" "}
          <Link to="/contact" className="font-medium text-indigo-700 hover:underline">contact the academy</Link>.
        </p>
      )}
    </>
  );
}
