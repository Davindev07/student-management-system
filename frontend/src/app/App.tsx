import { useEffect } from "react";
import { Route, Routes, useLocation } from "react-router-dom";
import { AppShell } from "../layouts/AppShell";
import { ProtectedPlatformRoute } from "../layouts/PlatformShell";
import { LandingPage } from "../features/landing/LandingPage";
import { LoginPage } from "../features/auth/LoginPage";
import { ResetPasswordPage } from "../features/auth/ResetPasswordPage";
import { WorkspaceHomePage } from "../features/platform/WorkspaceHomePage";
import { InstitutionPage } from "../features/platform/InstitutionPage";
import { UsersPage } from "../features/platform/UsersPage";
import { AcademicsPage } from "../features/platform/AcademicsPage";
import { StudentsV1Page } from "../features/platform/StudentsV1Page";
import { FacultyPage } from "../features/platform/FacultyPage";
import { GuardiansPage } from "../features/platform/GuardiansPage";
import { AccountPage, AuditPage } from "../features/platform/AuditAndAccountPages";
import { AttendancePage } from "../features/operations/AttendancePage";
import { TimetablePage } from "../features/operations/TimetablePage";
import { AssessmentsPage } from "../features/operations/AssessmentsPage";
import { AssignmentsPage, LeavesPage } from "../features/operations/AssignmentsAndLeavesPages";
import { CalendarPage, NoticesPage } from "../features/operations/NoticesAndCalendarPages";
import { StudentWorkspacePage } from "../features/operations/StudentWorkspacePage";
import { DashboardPage } from "../features/students/DashboardPage";
import { StudentListPage } from "../features/students/StudentListPage";
import { AddStudentPage } from "../features/students/AddStudentPage";
import { EditStudentPage } from "../features/students/EditStudentPage";
import { StudentDetailsPage } from "../features/students/StudentDetailsPage";
import { NotFoundPage } from "./NotFoundPage";

function RouteTitleManager() {
  const { pathname } = useLocation();

  useEffect(() => {
    let title = "Scholia — The operating system for modern education";
    if (pathname === "/login") title = "Sign in | Scholia Academic OS";
    else if (pathname === "/reset-password") title = "Reset Password | Scholia Academic OS";
    else if (pathname.startsWith("/platform/attendance")) title = "Attendance | Scholia";
    else if (pathname.startsWith("/platform/timetable")) title = "Timetable | Scholia";
    else if (pathname.startsWith("/platform/assessments")) title = "Exams & Marks | Scholia";
    else if (pathname.startsWith("/platform/assignments")) title = "Assignments | Scholia";
    else if (pathname.startsWith("/platform/leaves")) title = "Leave Requests | Scholia";
    else if (pathname.startsWith("/platform/notices")) title = "Notices | Scholia";
    else if (pathname.startsWith("/platform/calendar")) title = "Calendar | Scholia";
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
      <Routes>
        {/* Public editorial landing & auth portals */}
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />

        {/* Phase 2 & 3 Authenticated Scholia Academic OS Routes */}
        <Route path="/platform" element={<ProtectedPlatformRoute><WorkspaceHomePage /></ProtectedPlatformRoute>} />
        <Route path="/platform/attendance" element={<ProtectedPlatformRoute><AttendancePage /></ProtectedPlatformRoute>} />
        <Route path="/platform/timetable" element={<ProtectedPlatformRoute><TimetablePage /></ProtectedPlatformRoute>} />
        <Route path="/platform/assessments" element={<ProtectedPlatformRoute><AssessmentsPage /></ProtectedPlatformRoute>} />
        <Route path="/platform/assignments" element={<ProtectedPlatformRoute><AssignmentsPage /></ProtectedPlatformRoute>} />
        <Route path="/platform/leaves" element={<ProtectedPlatformRoute><LeavesPage /></ProtectedPlatformRoute>} />
        <Route path="/platform/notices" element={<ProtectedPlatformRoute><NoticesPage /></ProtectedPlatformRoute>} />
        <Route path="/platform/calendar" element={<ProtectedPlatformRoute><CalendarPage /></ProtectedPlatformRoute>} />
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
    </>
  );
}

export default App;
