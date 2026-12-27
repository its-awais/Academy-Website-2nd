
export type Role = "admin" | "subadmin";

export interface User {
  id: string;
  full_name: string;
  email: string;
  role: Role;
  is_active: boolean;
  must_change_password: boolean;
  last_login_at: string | null;
  created_at: string;
}

export interface Me {
  user: User;
  permissions: string[];
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
}

export interface PublicCourse {
  slug: string;
  name: string;
  duration_label: string;
  duration_months: number | null;
  description: string;
}

export interface Course {
  id: string;
  name: string;
  slug: string;
  duration_months: number | null;
  duration_label: string;
  description: string;
  standard_fee: string | null;
  admission_fee: string;
  is_active: boolean;
  sort_order: number;
}
export interface CourseListItem extends Course {
  active_student_count: number;
}
// Represents one student enrolled in a specific course,
// including their enrollment and payment summary.
export interface CourseStudent {
  student_id: string;
  student_name: string;
  roll_no: string | null;
  phone: string;

  enrollment_id: string;
  enrollment_date: string;
  status: EnrollmentStatus;

  total_fee: string;
  amount_paid: string;
  balance: string;
  payment_status: PaymentStatus;
}
export interface CourseCreate {
  name: string;
  slug: string;
  duration_months?: number | null;
  duration_label: string;
  description?: string;
  standard_fee?: string | null;
  admission_fee?: string;
  is_active?: boolean;
  sort_order?: number;
}

export type CourseUpdate = Partial<
  Omit<CourseCreate, "standard_fee" | "admission_fee">
>;

export interface CourseFeesUpdate {
  standard_fee?: string | null;
  admission_fee?: string;
}

export interface AcademyInfo {
  academy_name: string;
  tagline: string;
  about_text: string;
  address: string;
  phone: string;
  email: string;
  opening_hours: string;
}

export type StudentGender = "male" | "female" | "other";

export interface Student {
  id: string;
  full_name: string;
  guardian_name: string;
  cnic: string | null;
  roll_no: string | null;
  date_of_birth: string | null;
  gender: StudentGender | null;
  phone: string;
  guardian_phone: string | null;
  email: string | null;
  address: string | null;
  admission_date: string;
  is_active: boolean;
  created_by_id: string;
  created_at: string;
  updated_at: string;
}

export interface StudentCreate {
  full_name: string;
  guardian_name: string;
  cnic: string;
  roll_no?: string | null;
  date_of_birth?: string | null;
  gender?: StudentGender | null;
  phone: string;
  guardian_phone?: string | null;
  email?: string | null;
  address?: string | null;
  admission_date?: string | null;
}

export type StudentUpdate = Partial<StudentCreate>;

export type EnrollmentStatus = "active" | "completed" | "cancelled";

export interface Enrollment {
  id: string;
  student_id: string;
  course_id: string;
  student_name: string;
  course_name: string;
  enrollment_date: string;
  course_fee: string;
  admission_fee: string;
  discount_amount: string;
  total_fee: string;
  status: EnrollmentStatus;
  created_by_id: string;
  created_at: string;
  updated_at: string;
}

export interface EnrollmentCreate {
  student_id: string;
  course_id: string;
  discount_amount: string;
}

export interface EnrollmentStatusUpdate {
  status: EnrollmentStatus;
}

export type PaymentMethod =
  | "cash"
  | "bank_transfer"
  | "online_payment";

export type PaymentStatus =
  | "unpaid"
  | "partially_paid"
  | "paid";

export interface Payment {
  id: string;
  receipt_number: string;
  enrollment_id: string;
  student_name: string;
  amount: string;
  payment_method: PaymentMethod;
  reference_number: string | null;
  payment_date: string;
  recorded_by_id: string;
  created_at: string;
}

export interface PaymentCreate {
  enrollment_id: string;
  amount: string;
  payment_method: PaymentMethod;
  reference_number?: string | null;
  payment_date?: string | null;
}

// Defines the optional fields an Admin can update on a payment.
export interface PaymentUpdate {
  amount?: string;
  payment_method?: PaymentMethod;
  reference_number?: string | null;
  payment_date?: string;
}

export interface EnrollmentPaymentSummary {
  enrollment_id: string;
  total_fee: string;
  amount_paid: string;
  balance: string;
  payment_status: PaymentStatus;
}

export type AttendanceStatus = "present" | "absent" | "leave";

export interface Attendance {
  id: string;
  enrollment_id: string;
  attendance_date: string;
  status: AttendanceStatus;
  marked_by_id: string;
  remarks: string | null;
  created_at: string;
  updated_at: string;
  student_name: string;
  course_name: string;
}

export interface AttendanceCreate {
  enrollment_id: string;
  attendance_date: string;
  status: AttendanceStatus;
  remarks?: string | null;
}

export interface AttendanceUpdate {
  status?: AttendanceStatus;
  remarks?: string | null;
}
