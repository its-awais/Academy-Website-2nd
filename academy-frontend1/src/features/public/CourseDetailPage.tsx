import { Link, useParams } from "react-router-dom";
import { ApiError } from "@/lib/api";
import { useCourse } from "@/features/public/api";
import { QueryState } from "@/component/common/QueryState";

export default function CourseDetailPage() {
  const { slug = "" } = useParams();
  const course = useCourse(slug);
  const notFound = course.error instanceof ApiError && course.error.status === 404;
  return (
    <div className="max-w-2xl py-12">
      <Link to="/courses" className="text-sm text-slate-600 hover:underline">← All courses</Link>
      {notFound && (
        <div role="alert" className="mt-6 rounded-lg border border-slate-200 bg-white p-8 text-center">
          <h1 className="text-xl font-semibold">Course not found</h1>
          <p className="mt-2 text-slate-600">This course doesn’t exist or is no longer offered.</p>
          <Link to="/courses" className="mt-4 inline-block font-medium text-indigo-700 hover:underline">Browse courses</Link>
        </div>
      )}
      {!notFound && <QueryState isLoading={course.isLoading} isError={course.isError} onRetry={() => course.refetch()} label="Loading course" />}
      {course.data && (
        <article className="mt-6">
          <span className="rounded-full bg-indigo-50 px-3 py-1 text-sm font-medium text-indigo-800">{course.data.duration_label}</span>
          <h1 className="mt-3 text-3xl font-semibold">{course.data.name}</h1>
          <p className="mt-4 whitespace-pre-line text-slate-700">{course.data.description}</p>
          <div className="mt-8 rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="font-semibold">Want to join?</h2>
            <p className="mt-1 text-sm text-slate-600">Ask about the next batch and the fee at the academy.</p>
            <Link to="/contact" className="mt-4 inline-block rounded-md bg-indigo-700 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-800">Contact us</Link>
          </div>
        </article>
      )}
    </div>
  );
}
