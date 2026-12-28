import { lazy, Suspense, useEffect } from "react";
import { Route, Routes, useLocation } from "react-router-dom";
import { AppShell } from "../layouts/AppShell";
import { ProtectedPlatformRoute } from "../layouts/PlatformShell";
import { LandingPage } from "../features/landing/LandingPage";
import { Skeleton } from "../components/ui/Feedback";
import { NotFoundPage } from "./NotFoundPage";

// Route-based code splitting for fast initial landing-page load
const LoginPage = lazy(() => import("../features/auth/LoginPage").then((m) => ({ default: m.LoginPage })));
const ResetPasswordPage = lazy(() => import("../features/auth/ResetPasswordPage").then((m) => ({ default: m.ResetPasswordPage })));
const DemoPage = lazy(() => import("../features/demo/DemoPage").then((m) => ({ default: m.DemoPage })));
const WorkspaceHomePage = lazy(() => import("../features/platform/WorkspaceHomePage").then((m) => ({ default: m.WorkspaceHomePage })));
const InstitutionPage = lazy(() => import("../features/platform/InstitutionPage").then((m) => ({ default: m.InstitutionPage })));
const UsersPage = lazy(() => import("../features/platform/UsersPage").then((m) => ({ default: m.UsersPage })));
const AcademicsPage = lazy(() => import("../features/platform/AcademicsPage").then((m) => ({ default: m.AcademicsPage })));
const StudentsV1Page = lazy(() => import("../features/platform/StudentsV1Page").then((m) => ({ default: m.StudentsV1Page })));
const FacultyPage = lazy(() => import("../features/platform/FacultyPage").then((m) => ({ default: m.FacultyPage })));
const GuardiansPage = lazy(() => import("../features/platform/GuardiansPage").then((m) => ({ default: m.GuardiansPage })));
const AuditPage = lazy(() => import("../features/platform/AuditAndAccountPages").then((m) => ({ default: m.AuditPage })));
const AccountPage = lazy(() => import("../features/platform/AuditAndAccountPages").then((m) => ({ default: m.AccountPage })));
const AttendancePage = lazy(() => import("../features/operations/AttendancePage").then((m) => ({ default: m.AttendancePage })));
const TimetablePage = lazy(() => import("../features/operations/TimetablePage").then((m) => ({ default: m.TimetablePage })));
const AssessmentsPage = lazy(() => import("../features/operations/AssessmentsPage").then((m) => ({ default: m.AssessmentsPage })));
const AssignmentsPage = lazy(() => import("../features/operations/AssignmentsAndLeavesPages").then((m) => ({ default: m.AssignmentsPage })));
const LeavesPage = lazy(() => import("../features/operations/AssignmentsAndLeavesPages").then((m) => ({ default: m.LeavesPage })));
const NoticesPage = lazy(() => import("../features/operations/NoticesAndCalendarPages").then((m) => ({ default: m.NoticesPage })));
const CalendarPage = lazy(() => import("../features/operations/NoticesAndCalendarPages").then((m) => ({ default: m.CalendarPage })));
const StudentWorkspacePage = lazy(() => import("../features/operations/StudentWorkspacePage").then((m) => ({ default: m.StudentWorkspacePage })));
const ReportsPage = lazy(() => import("../features/reports/ReportsPage").then((m) => ({ default: m.ReportsPage })));
const DashboardPage = lazy(() => import("../features/students/DashboardPage").then((m) => ({ default: m.DashboardPage })));
const StudentListPage = lazy(() => import("../features/students/StudentListPage").then((m) => ({ default: m.StudentListPage })));
const AddStudentPage = lazy(() => import("../features/students/AddStudentPage").then((m) => ({ default: m.AddStudentPage })));
const EditStudentPage = lazy(() => import("../features/students/EditStudentPage").then((m) => ({ default: m.EditStudentPage })));
const StudentDetailsPage = lazy(() => import("../features/students/StudentDetailsPage").then((m) => ({ default: m.StudentDetailsPage })));

function RouteFallback() {
  return (
    <div className="min-h-[40vh] p-6 sm:p-8 space-y-4">
      <Skeleton className="h-9 w-56" />
      <Skeleton className="h-44 w-full max-w-4xl" />
    </div>
  );
}

function RouteTitleManager() {
  const { pathname } = useLocation();

  useEffect(() => {
    let title = "Scholia — The operating system for modern education";
    if (pathname === "/login") title = "Sign in | Scholia Academic OS";
    else if (pathname === "/demo") title = "Interactive Demo | Scholia Academic OS";
    else if (pathname === "/reset-password") title = "Reset Password | Scholia Academic OS";
    else if (pathname.startsWith("/platform/attendance")) title = "Attendance | Scholia";
    else if (pathname.startsWith("/platform/timetable")) title = "Timetable | Scholia";
    else if (pathname.startsWith("/platform/assessments")) title = "Exams & Marks | Scholia";
    else if (pathname.startsWith("/platform/assignments")) title = "Assignments | Scholia";
    else if (pathname.startsWith("/platform/leaves")) title = "Leave Requests | Scholia";
    else if (pathname.startsWith("/platform/notices")) title = "Notices | Scholia";
    else if (pathname.startsWith("/platform/calendar")) title = "Calendar | Scholia";
    else if (pathname.startsWith("/platform/reports")) title = "Reports | Scholia";
    else if (pathname.startsWith("/platform")) title = "Workspace | Scholia Academic OS";
    else if (pathname.startsWith("/app") || pathname.startsWith("/dashboard")) title = "Sample Dashboard | Scholia";
    else if (pathname === "/students") title = "Sample Students | Scholia";
    else if (pathname === "/add") title = "Add Student | Scholia";
    else if (pathname.startsWith("/edit/")) title = "Edit Student | Scholia";
    else if (pathname.startsWith("/student/")) title = "Student Profile | Scholia";
    document.title = title;
  }, [pathname]);

  return null;
}

export function App() {
  return (
    <>
      <RouteTitleManager />
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          {/* Public editorial landing, isolated interactive demo & auth portals */}
          <Route path="/" element={<LandingPage />} />
          <Route path="/demo" element={<DemoPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />

          {/* Authenticated Scholia Academic OS Routes */}
          <Route path="/platform" element={<ProtectedPlatformRoute><WorkspaceHomePage /></ProtectedPlatformRoute>} />
          <Route path="/platform/attendance" element={<ProtectedPlatformRoute><AttendancePage /></ProtectedPlatformRoute>} />
          <Route path="/platform/timetable" element={<ProtectedPlatformRoute><TimetablePage /></ProtectedPlatformRoute>} />
          <Route path="/platform/assessments" element={<ProtectedPlatformRoute><AssessmentsPage /></ProtectedPlatformRoute>} />
          <Route path="/platform/assignments" element={<ProtectedPlatformRoute><AssignmentsPage /></ProtectedPlatformRoute>} />
          <Route path="/platform/leaves" element={<ProtectedPlatformRoute><LeavesPage /></ProtectedPlatformRoute>} />
          <Route path="/platform/notices" element={<ProtectedPlatformRoute><NoticesPage /></ProtectedPlatformRoute>} />
          <Route path="/platform/calendar" element={<ProtectedPlatformRoute><CalendarPage /></ProtectedPlatformRoute>} />
          <Route path="/platform/reports" element={<ProtectedPlatformRoute><ReportsPage /></ProtectedPlatformRoute>} />
          <Route path="/platform/students" element={<ProtectedPlatformRoute><StudentsV1Page /></ProtectedPlatformRoute>} />
          <Route path="/platform/students/:id" element={<ProtectedPlatformRoute><StudentWorkspacePage /></ProtectedPlatformRoute>} />
          <Route path="/platform/academics" element={<ProtectedPlatformRoute allowedRoles={["administrator", "principal", "hod", "teacher"]}><AcademicsPage /></ProtectedPlatformRoute>} />
          <Route path="/platform/faculty" element={<ProtectedPlatformRoute allowedRoles={["administrator", "principal", "hod"]}><FacultyPage /></ProtectedPlatformRoute>} />
          <Route path="/platform/guardians" element={<ProtectedPlatformRoute allowedRoles={["administrator", "principal"]}><GuardiansPage /></ProtectedPlatformRoute>} />
          <Route path="/platform/users" element={<ProtectedPlatformRoute allowedRoles={["administrator"]}><UsersPage /></ProtectedPlatformRoute>} />
          <Route path="/platform/institution" element={<ProtectedPlatformRoute allowedRoles={["administrator", "principal"]}><InstitutionPage /></ProtectedPlatformRoute>} />
          <Route path="/platform/audit" element={<ProtectedPlatformRoute allowedRoles={["administrator", "principal"]}><AuditPage /></ProtectedPlatformRoute>} />
          <Route path="/platform/account" element={<ProtectedPlatformRoute><AccountPage /></ProtectedPlatformRoute>} />

          {/* Preserved Phase 1 Student CRUD Demo / Local API routes (isolated from /platform) */}
          <Route path="/app" element={<AppShell><DashboardPage /></AppShell>} />
          <Route path="/dashboard" element={<AppShell><DashboardPage /></AppShell>} />
          <Route path="/students" element={<AppShell><StudentListPage /></AppShell>} />
          <Route path="/add" element={<AppShell><AddStudentPage /></AppShell>} />
          <Route path="/edit/:id" element={<AppShell><EditStudentPage /></AppShell>} />
          <Route path="/student/:id" element={<AppShell><StudentDetailsPage /></AppShell>} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </>
  );
}

export default App;
