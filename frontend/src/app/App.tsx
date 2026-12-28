import { useEffect } from "react";
import { Route, Routes, useLocation } from "react-router-dom";
import { AppShell } from "../layouts/AppShell";
import { LandingPage } from "../features/landing/LandingPage";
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
    if (pathname.startsWith("/app") || pathname.startsWith("/dashboard")) {
      title = "Dashboard | Scholia";
    } else if (pathname === "/students") {
      title = "Students | Scholia";
    } else if (pathname === "/add") {
      title = "Add Student | Scholia";
    } else if (pathname.startsWith("/edit/")) {
      title = "Edit Student | Scholia";
    } else if (pathname.startsWith("/student/")) {
      title = "Student Profile | Scholia";
    }
    document.title = title;
  }, [pathname]);

  return null;
}

export function App() {
  return (
    <>
      <RouteTitleManager />
      <Routes>
        <Route path="/" element={<LandingPage />} />

        {/* Preserved operational student CRUD routes inside the new responsive AppShell */}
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
