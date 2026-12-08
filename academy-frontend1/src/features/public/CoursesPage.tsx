import { useMemo, useState } from "react";
import { useCourses } from "@/features/public/api";
import { CourseCard } from "@/features/public/CourseCard";
import { QueryState } from "@/component/common/QueryState";
import { useDebounce } from "@/hooks/useDebounce";
import type { PublicCourse } from "@/types/api";

const FILTERS: { id: string; label: string; test: (c: PublicCourse) => boolean }[] = [
  { id: "all", label: "Any length", test: () => true },
  { id: "short", label: "Up to 2 months", test: (c) => c.duration_months !== null && c.duration_months <= 2 },
  { id: "three", label: "3 months", test: (c) => c.duration_months === 3 },
  { id: "long", label: "6 months or more", test: (c) => c.duration_months !== null && c.duration_months >= 6 },
];

export default function CoursesPage() {
  const courses = useCourses();
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const q = useDebounce(search.trim().toLowerCase(), 250);
  const shown = useMemo(() => {
    const test = FILTERS.find((f) => f.id === filter)!.test;
    return (courses.data ?? []).filter((c) => test(c) && (!q || c.name.toLowerCase().includes(q)));
  }, [courses.data, filter, q]);

  return (
    <div className="py-12">
      <h1 className="text-3xl font-semibold">Courses</h1>
      <p className="mt-2 text-slate-600">Every course is taught in person at the academy.</p>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <label htmlFor="course-search" className="sr-only">Search courses</label>
        <input id="course-search" type="search" placeholder="Search courses" value={search} onChange={(e) => setSearch(e.target.value)}
          className="w-full max-w-xs rounded-md border border-slate-300 bg-white px-3 py-2 text-sm" />
        <div role="group" aria-label="Filter by course length" className="flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <button key={f.id} type="button" aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}
              className={`rounded-full border px-3 py-1.5 text-sm ${filter === f.id ? "border-indigo-700 bg-indigo-700 text-white" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"}`}>
              {f.label}
            </button>
          ))}
        </div>
      </div>
      <QueryState isLoading={courses.isLoading} isError={courses.isError} onRetry={() => courses.refetch()} label="Loading courses" />
      {courses.data && (
        <>
          <p className="mt-6 text-sm text-slate-600" aria-live="polite">{shown.length} of {courses.data.length} courses</p>
          {shown.length === 0
            ? <p className="mt-4 rounded-lg border border-slate-200 bg-white p-6 text-center text-slate-600">No courses match. Try a different length or search.</p>
            : <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{shown.map((c) => <CourseCard key={c.slug} course={c} />)}</div>}
        </>
      )}
    </div>
  );
}
