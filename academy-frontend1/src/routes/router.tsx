
import { lazy, Suspense } from "react";
import { createBrowserRouter } from "react-router-dom";

import PublicLayout from "@/component/layout/PublicLayout";
import DashboardLayout from "@/component/layout/DashboardLayout";
import { ProtectedRoute, RequirePermission } from "@/features/auth/guards";
import { Spinner } from "@/component/common/Spinner";
import PublicAccountRoute from "@/features/account/PublicAccountRoute";
import PublicRequireAuth from "@/features/public-auth/PublicRequireAuth";

// Staff pages
const StudentsPage = lazy(() => import("@/features/students/StudentsPage"));
const EnrollmentsPage = lazy(() => import("@/features/enrollments/EnrollmentsPage"));
const LoginPage = lazy(() => import("@/features/auth/LoginPage"));
const DashboardPage = lazy(() => import("@/features/dashboard/DashboardPage"));
const SettingsPage = lazy(() => import("@/features/settings/SettingsPage"));
const UsersPage = lazy(() => import("@/features/users/UsersPage"));
const ChangePasswordPage = lazy(() => import("@/features/auth/ChangePasswordPage"));
const AdminCoursesPage = lazy(() => import("@/features/courses/CoursePage"));
const CourseStudentsPage = lazy(() => import("@/features/courses/CourseStudentsPage"));
const PaymentsPage = lazy(() => import("@/features/payments/PaymentsPage"));
const AttendancePage = lazy(() => import("@/features/attendance/AttendancePage"));

// Public website pages
const HomePage = lazy(() => import("@/features/public/HomePage"));
const AboutPage = lazy(() => import("@/features/public/AboutPage"));
const CoursesPage = lazy(() => import("@/features/public/CoursesPage"));
const CourseDetailPage = lazy(() => import("@/features/public/CourseDetailPage"));
const ContactPage = lazy(() => import("@/features/public/ContactPage"));

// Public authentication pages
const AuthLayout = lazy(() => import("@/features/public-auth/components/AuthLayout"));
const PublicLoginPage = lazy(() => import("@/features/public-auth/PublicLoginPage"));
const PublicSignupPage = lazy(() => import("@/features/public-auth/PublicSignupPage"));
const VerifyEmailPage = lazy(() => import("@/features/public-auth/VerifyEmailPage"));
const ForgotPasswordPage = lazy(() => import("@/features/public-auth/ForgotPasswordPage"));
const ResetPasswordPage = lazy(() => import("@/features/public-auth/ResetPasswordPage"));

// Public account pages
const AccountPage = lazy(() => import("@/features/account/AccountPage"));
const ProfilePage = lazy(() => import("@/features/account/ProfilePage"));
const MyEnrollmentsPage = lazy(() => import("@/features/account/MyEnrollmentsPage"));

const lazyEl = (el: React.ReactNode) => (
  <Suspense fallback={<Spinner />}>{el}</Suspense>
);

export const routes = [
  // Public website: requires public-user authentication
  {
    element: <PublicLayout />,
    children: [
      {
        element: <PublicRequireAuth />,
        children: [
          { path: "/", element: lazyEl(<HomePage />) },
          { path: "/about", element: lazyEl(<AboutPage />) },
          { path: "/courses", element: lazyEl(<CoursesPage />) },
          { path: "/courses/:slug", element: lazyEl(<CourseDetailPage />) },
          { path: "/contact", element: lazyEl(<ContactPage />) },

          // Authenticated public-user account
          {
            element: <PublicAccountRoute />,
            children: [
              { path: "/account", element: lazyEl(<AccountPage />) },
              { path: "/account/profile", element: lazyEl(<ProfilePage />) },
              { path: "/account/enrollments", element: lazyEl(<MyEnrollmentsPage />) },
            ],
          },
        ],
      },

      // Separate staff login
      {
        path: "/staff/login",
        element: lazyEl(<LoginPage />),
      },
    ],
  },

  // Public authentication: accessible without login
  {
    element: lazyEl(<AuthLayout />),
    children: [
      { path: "/login", element: lazyEl(<PublicLoginPage />) },
      { path: "/signup", element: lazyEl(<PublicSignupPage />) },
      { path: "/verify-email", element: lazyEl(<VerifyEmailPage />) },
      { path: "/forgot-password", element: lazyEl(<ForgotPasswordPage />) },
      { path: "/reset-password", element: lazyEl(<ResetPasswordPage />) },
    ],
  },

  // Staff dashboard: separate staff authentication and permissions
  {
    path: "/app",
    element: <ProtectedRoute />,
    children: [
      {
        element: <DashboardLayout />,
        children: [
          { index: true, element: lazyEl(<DashboardPage />) },

          {
            path: "students",
            element: lazyEl(
              <RequirePermission permission="students:view">
                <StudentsPage />
              </RequirePermission>
            ),
          },

          {
            path: "enrollments",
            element: lazyEl(
              <RequirePermission permission="enrollments:view">
                <EnrollmentsPage />
              </RequirePermission>
            ),
          },

          {
            path: "payments",
            element: lazyEl(
              <RequirePermission permission="payments:view">
                <PaymentsPage />
              </RequirePermission>
            ),
          },

          {
            path: "attendance",
            element: lazyEl(
              <RequirePermission permission="attendance:view">
                <AttendancePage />
              </RequirePermission>
            ),
          },

          {
            path: "users",
            element: lazyEl(
              <RequirePermission permission="users:manage">
                <UsersPage />
              </RequirePermission>
            ),
          },

          {
            path: "courses",
            element: lazyEl(
              <RequirePermission permission="courses:view">
                <AdminCoursesPage />
              </RequirePermission>
            ),
          },

          {
            path: "courses/:courseId/students",
            element: lazyEl(
              <RequirePermission permission="enrollments:view">
                <CourseStudentsPage />
              </RequirePermission>
            ),
          },

          {
            path: "settings",
            element: lazyEl(
              <RequirePermission permission="settings:manage">
                <SettingsPage />
              </RequirePermission>
            ),
          },

          {
            path: "change-password",
            element: lazyEl(<ChangePasswordPage />),
          },
        ],
      },
    ],
  },

  // 404
  {
    path: "*",
    element: <div className="p-10 text-center">Page not found</div>,
  },
];

export const router = createBrowserRouter(routes);
