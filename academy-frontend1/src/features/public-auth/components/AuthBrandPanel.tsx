import { useRef } from "react";
import { Link } from "react-router-dom";
import { GraduationCap } from "lucide-react";
import { useAcademyInfo, useCourses } from "@/features/public/api";
import { useBrandEntrance } from "../hooks/useAuthAnimations";

/** The academy's name and real course list, ruled like a class register. */
export default function AuthBrandPanel() {
  const ref = useRef<HTMLElement>(null);
  const { data: info } = useAcademyInfo();
  const courses = (useCourses().data ?? []).slice(0, 5);
  useBrandEntrance(ref, courses.length);
  const name = info?.academy_name ?? "Academy";

  return (
    <aside ref={ref} className="flex flex-col justify-between gap-10 bg-indigo-950 px-6 py-5 text-white lg:min-h-screen lg:px-12 lg:py-10">
      <Link to="/" className="flex items-center gap-3 self-start" aria-label={`${name}, back to the website`}>
        <span data-mark className="flex size-11 items-center justify-center rounded-xl bg-amber-300 text-indigo-950">
          <GraduationCap aria-hidden />
        </span>
        <span className="text-sm text-indigo-200">Back to website</span>
      </Link>
      <div>
        <p className="text-2xl font-bold tracking-tight lg:text-6xl lg:leading-[1.05]">
          {name.split(" ").map((word, i) => (
            <span key={i} className="mr-[0.25em] inline-block overflow-hidden pb-1 align-bottom">
              <span data-word className="inline-block">{word}</span>
            </span>
          ))}
        </p>
        {info?.tagline && <p className="mt-2 max-w-md text-indigo-200 lg:text-lg">{info.tagline}</p>}
      </div>
      <ul className="hidden lg:block" aria-label="Some of our courses">
        {courses.map((c) => (
          <li key={c.slug} className="relative flex justify-between gap-4 py-3">
            <span data-rule aria-hidden className="absolute inset-x-0 top-0 h-px bg-indigo-700" />
            <span data-course className="font-medium">{c.name}</span>
            <span data-course className="text-indigo-300">{c.duration_label}</span>
          </li>
        ))}
      </ul>
    </aside>
  );
}
