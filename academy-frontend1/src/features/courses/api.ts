
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import { api } from "@/lib/api";
import type {
  Course,
  CourseListItem,
  CourseStudent,
  CourseCreate,
  CourseUpdate,
  CourseFeesUpdate,
  Page,
} from "@/types/api";

export const PAGE_SIZE = 10;

interface CourseFilters {
  page: number;
  q: string;
  is_active?: boolean;
}
interface CourseStudentFilters {
  courseId: string;
  page: number;
  q: string;
  status: "active" | "completed" | "cancelled";
}
// Fetches courses with search, status filters, and pagination.
export const useCourses = ({ page, q, is_active }: CourseFilters) =>
  useQuery({
    queryKey: ["courses", page, q, is_active],
    queryFn: () => {
      const params = new URLSearchParams({
        p: String(page),
        page_size: String(PAGE_SIZE),
      });

      if (q) params.set("q", q);

      if (is_active !== undefined) {
        params.set("is_active", String(is_active));
      }

      return api<Page<CourseListItem>>(`/courses?${params}`);
    },
    placeholderData: keepPreviousData,
  });

// Handles course mutations and refreshes affected course queries.
function useCourseMutation<T>(
  mutationFn: (data: T) => Promise<Course>
) {
  const qc = useQueryClient();

  return useMutation({
    mutationFn,
    onSuccess: (course) => {
      qc.invalidateQueries({ queryKey: ["courses"] });
      qc.setQueryData(["courses", course.id], course);
    },
  });
}

// Creates a new course.
export const useCreateCourse = () =>
  useCourseMutation((data: CourseCreate) =>
    api<Course>("/courses", {
      method: "POST",
      body: data,
    })
  );

// Updates course details without changing fees.
export const useUpdateCourse = () =>
  useCourseMutation(({ id, ...data }: CourseUpdate & { id: string }) =>
    api<Course>(`/courses/${id}`, {
      method: "PATCH",
      body: data,
    })
  );

// Updates standard and admission fees separately.
export const useUpdateCourseFees = () =>
  useCourseMutation(
    ({ id, ...data }: CourseFeesUpdate & { id: string }) =>
      api<Course>(`/courses/${id}/fees`, {
        method: "PATCH",
        body: data,
      })
  );

// Activates or deactivates a course.
export const useSetCourseActive = () =>
  useCourseMutation(({ id, active }: { id: string; active: boolean }) =>
    api<Course>(`/courses/${id}/status?is_active=${active}`, {
      method: "PATCH",
    })
  );
// Fetches students enrolled in a specific course.
export const useCourseStudents = ({
  courseId,
  page,
  q,
  status,
}: CourseStudentFilters) =>
  useQuery({
    queryKey: ["courses", courseId, "students", page, q, status],
    queryFn: () => {
      const params = new URLSearchParams({
        p: String(page),
        page_size: String(PAGE_SIZE),
        status,
      });

      if (q) params.set("q", q);

      return api<Page<CourseStudent>>(
        `/courses/${courseId}/students?${params}`
      );
    },
    enabled: Boolean(courseId),
    placeholderData: keepPreviousData,
  });