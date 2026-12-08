import { Link } from "react-router-dom";
import { useAcademyInfo, useCourses } from "@/features/public/api";
import { CourseCard } from "@/features/public/CourseCard";
import { QueryState } from "@/component/common/QueryState";

export default function HomePage() {
  const info = useAcademyInfo();
  const courses = useCourses();
  return (
    <div>
      <section className="py-14">
        <h1 className="max-w-2xl text-4xl font-semibold tracking-tight text-slate-900 md:text-5xl">{info.data?.academy_name ?? "Academy"}</h1>
        <p className="mt-4 max-w-xl text-lg text-slate-600">{info.data?.tagline ?? ""}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link to="/courses" className="rounded-md bg-indigo-700 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-800">Browse courses</Link>
          <Link to="/contact" className="rounded-md border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-100">Contact us</Link>
        </div>
      </section>
      <section className="pb-14">
        <div className="flex items-end justify-between">
          <h2 className="text-2xl font-semibold">Our courses</h2>
          <Link to="/courses" className="text-sm font-medium text-indigo-700 hover:underline">View all</Link>
        </div>
        <QueryState isLoading={courses.isLoading} isError={courses.isError} onRetry={() => courses.refetch()} label="Loading courses" />
        {courses.data && courses.data.length === 0 && <p className="mt-4 text-slate-600">Courses will be listed here soon.</p>}
        {courses.data && courses.data.length > 0 && (
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {courses.data.slice(0, 6).map((c) => <CourseCard key={c.slug} course={c} />)}
          </div>
        )}
      </section>
    </div>
  );
}
