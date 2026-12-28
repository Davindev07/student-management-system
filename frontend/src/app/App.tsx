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
import { DashboardPage } from "../features/students/DashboardPage";
import { StudentListPage } from "../features/students/StudentListPage";
import { AddStudentPage } from "../features/students/AddStudentPage";
import { EditStudentPage } from "../features/students/EditStudentPage";
import { StudentDetailsPage } from "../features/students/StudentDetailsPage";
import { NotFoundPage } from "./NotFoundPage";

function RouteTitleManager() {
  const { pathname } = useLocation();

  useEffect(() => {
    let title = "Scholia — Academic Management Platform";
    if (pathname === "/login") title = "Sign in | Scholia";
    else if (pathname === "/reset-password") title = "Reset Password | Scholia";
    else if (pathname.startsWith("/platform")) title = "Workspace | Scholia";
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
        {/* Public editorial landing & auth entry */}
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />

        {/* Phase 2 Authenticated & RBAC-Protected Platform Routes */}
        <Route
          path="/platform"
          element={
            <ProtectedPlatformRoute>
              <WorkspaceHomePage />
            </ProtectedPlatformRoute>
          }
        />
        <Route
          path="/platform/students"
          element={
            <ProtectedPlatformRoute>
              <StudentsV1Page />
            </ProtectedPlatformRoute>
          }
        />
        <Route
          path="/platform/academics"
          element={
            <ProtectedPlatformRoute allowedRoles={["administrator", "principal", "hod", "teacher"]}>
              <AcademicsPage />
            </ProtectedPlatformRoute>
          }
        />
        <Route
          path="/platform/faculty"
          element={
            <ProtectedPlatformRoute allowedRoles={["administrator", "principal", "hod"]}>
              <FacultyPage />
            </ProtectedPlatformRoute>
          }
        />
        <Route
          path="/platform/guardians"
          element={
            <ProtectedPlatformRoute allowedRoles={["administrator", "principal"]}>
              <GuardiansPage />
            </ProtectedPlatformRoute>
          }
        />
        <Route
          path="/platform/users"
          element={
            <ProtectedPlatformRoute allowedRoles={["administrator"]}>
              <UsersPage />
            </ProtectedPlatformRoute>
          }
        />
        <Route
          path="/platform/institution"
          element={
            <ProtectedPlatformRoute allowedRoles={["administrator", "principal"]}>
              <InstitutionPage />
            </ProtectedPlatformRoute>
          }
        />
        <Route
          path="/platform/audit"
          element={
            <ProtectedPlatformRoute allowedRoles={["administrator", "principal"]}>
              <AuditPage />
            </ProtectedPlatformRoute>
          }
        />
        <Route
          path="/platform/account"
          element={
            <ProtectedPlatformRoute>
              <AccountPage />
            </ProtectedPlatformRoute>
          }
        />

        {/* Preserved Phase 1 Student CRUD Demo / Local API routes (isolated from /platform) */}
        <Route
          path="/app"
          element={
            <AppShell>
              <DashboardPage />
            </AppShell>
          }
        />
        <Route
          path="/dashboard"
          element={
            <AppShell>
              <DashboardPage />
            </AppShell>
          }
        />
        <Route
          path="/students"
          element={
            <AppShell>
              <StudentListPage />
            </AppShell>
          }
        />
        <Route
          path="/add"
          element={
            <AppShell>
              <AddStudentPage />
            </AppShell>
          }
        />
        <Route
          path="/edit/:id"
          element={
            <AppShell>
              <EditStudentPage />
            </AppShell>
          }
        />
        <Route
          path="/student/:id"
          element={
            <AppShell>
              <StudentDetailsPage />
            </AppShell>
          }
        />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </>
  );
}

export default App;
