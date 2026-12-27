
import { useQuery } from "@tanstack/react-query";

import { api } from "@/lib/api";

export interface TodayAttendance {
  present: number;
  absent: number;
  leave: number;
}

export interface MonthlyPayment {
  month: string;
  amount: string;
}

export interface Dashboard {
  active_students?: number;
  active_courses?: number;
  active_enrollments?: number;
  total_payments_collected?: string;
  outstanding_balance?: string;
  monthly_payments?: MonthlyPayment[];
  today_attendance?: TodayAttendance;
}

// Fetches dashboard statistics for the authenticated user.
async function getDashboard(): Promise<Dashboard> {
  return api<Dashboard>("/dashboard", {
    method: "GET",
  });
}

// Provides dashboard statistics through React Query.
export function useDashboard() {
  return useQuery({
    queryKey: ["dashboard"],
    queryFn: getDashboard,
  });
}
