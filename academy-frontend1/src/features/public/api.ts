import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { AcademyInfo, PublicCourse } from "@/types/api";

const FIVE_MIN = 5 * 60_000;

export const useAcademyInfo = () =>
  useQuery({ queryKey: ["academy-info"], queryFn: () => api<AcademyInfo>("/public/academy-info"), staleTime: FIVE_MIN });

export const useCourses = () =>
  useQuery({ queryKey: ["public-courses"], queryFn: () => api<PublicCourse[]>("/public/courses"), staleTime: FIVE_MIN });

export const useCourse = (slug: string) =>
  useQuery({ queryKey: ["public-course", slug], queryFn: () => api<PublicCourse>(`/public/courses/${encodeURIComponent(slug)}`), staleTime: FIVE_MIN });
