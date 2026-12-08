import { Link } from "react-router-dom";
import { useAcademyInfo, useCourses } from "@/features/public/api";
import { QueryState } from "@/component/common/QueryState";

export default function AboutPage() {
  const info = useAcademyInfo();
  const courses = useCourses();
  const paragraphs = (info.data?.about_text ?? "").split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  return (
    <div className="max-w-2xl py-12">
      <h1 className="text-3xl font-semibold">About {info.data?.academy_name ?? "us"}</h1>
      <QueryState isLoading={info.isLoading} isError={info.isError} onRetry={() => info.refetch()} label="Loading" />
      {paragraphs.map((p, i) => <p key={i} className="mt-4 text-slate-700">{p}</p>)}
      {courses.data && courses.data.length > 0 && (
        <p className="mt-6 text-slate-700">
          We currently teach {courses.data.length} courses, all in person at the academy. <Link to="/courses" className="font-medium text-indigo-700 hover:underline">See the courses</Link>.
        </p>
      )}
    </div>
  );
}
