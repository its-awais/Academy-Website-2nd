
import { lazy, Suspense } from "react";
import { createBrowserRouter } from "react-router-dom";
import PublicLayout from "@/component/layout/PublicLayout";
import DashboardLayout from "@/component/layout/DashboardLayout";
import { ProtectedRoute, RequirePermission } from "@/features/auth/guards";
import { Spinner } from "@/component/common/Spinner";
const StudentsPage = lazy(() => import("@/features/students/StudentsPage"));
const EnrollmentsPage = lazy(() => import("@/features/enrollments/EnrollmentsPage")); 
const HomePage = lazy(() => import("@/features/public/HomePage"));
const LoginPage = lazy(() => import("@/features/auth/LoginPage"));
const DashboardPage = lazy(() => import("@/features/dashboard/DashboardPage"));
const AboutPage = lazy(() => import("@/features/public/AboutPage"));
const CoursesPage = lazy(() => import("@/features/public/CoursesPage"));
const CourseDetailPage = lazy(() => import("@/features/public/CourseDetailPage"));
const ContactPage = lazy(() => import("@/features/public/ContactPage"));
const SettingsPage = lazy(() => import("@/features/settings/SettingsPage"));
const UsersPage = lazy(() => import("@/features/users/UsersPage"));
const ChangePasswordPage = lazy(() => import("@/features/auth/ChangePasswordPage"));
const AdminCoursesPage = lazy(
  () => import("@/features/courses/CoursePage")
);
const CourseStudentsPage = lazy(
  () => import("@/features/courses/CourseStudentsPage")
);
const PaymentsPage = lazy(
  () => import("@/features/payments/PaymentsPage")
);
const AttendancePage = lazy(
  () => import("@/features/attendance/AttendancePage")
);  

const lazyEl = (el: React.ReactNode) => (
  <Suspense fallback={<Spinner />}>{el}</Suspense>
);

export const routes = [
  {
    element: <PublicLayout />,
    children: [
      { path: "/", element: lazyEl(<HomePage />) },
      { path: "/about", element: lazyEl(<AboutPage />) },
      { path: "/courses", element: lazyEl(<CoursesPage />) },
      { path: "/courses/:slug", element: lazyEl(<CourseDetailPage />) },
      { path: "/contact", element: lazyEl(<ContactPage />) },

      {
        path: "/admin/login",
        element: lazyEl(<LoginPage portal="admin" />),
      },

      {
        path: "/staff/login",
        element: lazyEl(<LoginPage portal="staff" />),
      },
      
    ],
  },
 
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

  {
    path: "*",
    element: <div className="p-10 text-center">Page not found</div>,
  },
];

export const router = createBrowserRouter(routes);
