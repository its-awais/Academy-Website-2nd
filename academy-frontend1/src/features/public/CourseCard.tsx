import { Link } from "react-router-dom";
import type { PublicCourse } from "@/types/api";

export function CourseCard({ course }: { course: PublicCourse }) {
  return (
    <Link to={`/courses/${course.slug}`}
      className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-indigo-400 hover:shadow">
      <span className={`self-start rounded-full px-2.5 py-0.5 text-xs font-medium ${course.duration_months === null ? "bg-amber-100 text-amber-900" : "bg-indigo-50 text-indigo-800"}`}>
        {course.duration_label}
      </span>
      <h3 className="text-lg font-semibold text-slate-900">{course.name}</h3>
      <p className="line-clamp-3 text-sm text-slate-600">{course.description}</p>
    </Link>
  );
}
