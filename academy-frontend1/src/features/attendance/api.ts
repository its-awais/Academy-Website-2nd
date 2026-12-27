
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import { api } from "@/lib/api";
import type {
  Attendance,
  AttendanceCreate,
  AttendanceStatus,
  AttendanceUpdate,
  Page,
} from "@/types/api";

export const PAGE_SIZE = 10;

interface AttendanceFilters {
  page: number;
  attendance_date?: string;
  status?: AttendanceStatus;
  student_id?: string;
  course_id?: string;
}

// Builds URL parameters for attendance listing filters.
function buildAttendanceParams(filters: AttendanceFilters) {
  const params = new URLSearchParams({
    p: String(filters.page),
    page_size: String(PAGE_SIZE),
  });

  if (filters.attendance_date) {
    params.set("attendance_date", filters.attendance_date);
  }

  if (filters.status) params.set("status", filters.status);
  if (filters.student_id) params.set("student_id", filters.student_id);
  if (filters.course_id) params.set("course_id", filters.course_id);

  return params;
}

// Fetches attendance records with filters and pagination.
export const useAttendance = (filters: AttendanceFilters) =>
  useQuery({
    queryKey: [
      "attendance",
      filters.page,
      filters.attendance_date,
      filters.status,
      filters.student_id,
      filters.course_id,
    ],
    queryFn: () =>
      api<Page<Attendance>>(
        `/attendance?${buildAttendanceParams(filters)}`
      ),
    placeholderData: keepPreviousData,
  });

// Fetches one attendance record by its UUID.
export const useAttendanceRecord = (id: string) =>
  useQuery({
    queryKey: ["attendance", "detail", id],
    queryFn: () => api<Attendance>(`/attendance/${id}`),
    enabled: Boolean(id),
  });

// Marks attendance for an enrollment.
export const useMarkAttendance = () => {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: (data: AttendanceCreate) =>
      api<Attendance>("/attendance", {
        method: "POST",
        body: data,
      }),

    onSuccess: () => {
  qc.invalidateQueries({ queryKey: ["attendance"] });
},
  });
};

// Corrects an existing attendance record.
export const useCorrectAttendance = () => {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: ({
      attendanceId,
      data,
    }: {
      attendanceId: string;
      data: AttendanceUpdate;
    }) =>
      api<Attendance>(`/attendance/${attendanceId}`, {
        method: "PATCH",
        body: data,
      }),

    onSuccess: (attendance) => {
      qc.invalidateQueries({ queryKey: ["attendance"] });
      qc.setQueryData(
        ["attendance", "detail", attendance.id],
        attendance
      );
    },
  });
};
