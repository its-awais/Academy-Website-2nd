export type Role = "admin" | "subadmin";

export interface User {
  id: string; full_name: string; email: string; role: Role;
  is_active: boolean; must_change_password: boolean;
  last_login_at: string | null; created_at: string;
}
export interface Me { user: User; permissions: string[] }
export interface Page<T> { items: T[]; total: number; page: number; page_size: number }

export interface PublicCourse { slug: string; name: string; duration_label: string; duration_months: number | null; description: string }
export interface AcademyInfo {
  academy_name: string; tagline: string; about_text: string;
  address: string; phone: string; email: string; opening_hours: string;
}
