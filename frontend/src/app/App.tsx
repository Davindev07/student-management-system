import { lazy, Suspense, useEffect, useRef } from "react";
import { isSensitivePathname, usePreferences } from "../context/PreferencesContext";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { ProtectedPlatformRoute } from "../layouts/PlatformShell";
import { LandingPage } from "../features/landing/LandingPage";
import { Skeleton } from "../components/ui/Feedback";
import { SITE_CONFIG } from "../config/siteConfig";
import { NotFoundPage } from "./NotFoundPage";

// Route-based code splitting for fast initial landing-page load
const LoginPage = lazy(() => import("../features/auth/LoginPage").then((m) => ({ default: m.LoginPage })));
const ResetPasswordPage = lazy(() => import("../features/auth/ResetPasswordPage").then((m) => ({ default: m.ResetPasswordPage })));
const RegisterPage = lazy(() => import("../features/developer/RegisterPage").then((m) => ({ default: m.RegisterPage })));
const DemoPage = lazy(() => import("../features/demo/DemoPage").then((m) => ({ default: m.DemoPage })));
const DeveloperPage = lazy(() => import("../features/developer/DeveloperPage").then((m) => ({ default: m.DeveloperPage })));
const ContactPage = lazy(() => import("../features/developer/ContactPage").then((m) => ({ default: m.ContactPage })));
const PricingPage = lazy(() => import("../features/developer/PricingPage").then((m) => ({ default: m.PricingPage })));
const PrivacyPage = lazy(() => import("../features/developer/TrustPages").then((m) => ({ default: m.PrivacyPage })));
const TermsPage = lazy(() => import("../features/developer/TrustPages").then((m) => ({ default: m.TermsPage })));
const SecurityPage = lazy(() => import("../features/developer/TrustPages").then((m) => ({ default: m.SecurityPage })));
const HelpPage = lazy(() => import("../features/help/UserGuidePage").then((m) => ({ default: m.UserGuidePage })));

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

function RouteFallback() {
  return (
    <div className="min-h-[40vh] p-6 sm:p-8 space-y-4">
      <Skeleton className="h-9 w-56" />
      <Skeleton className="h-44 w-full max-w-4xl" />
    </div>
  );
}

const ROUTE_META: Record<string, { title: string; description: string; noindex?: boolean }> = {
  "/": {
    title: "Scholia Academic OS — Education, connected.",
    description:
      "Every classroom. Every learner. One connected workspace. Unified school and college management software for attendance, timetables, exams, assignments, reports, and guardian portals."
  },
  "/demo": {
    title: "Interactive Demo | Scholia Academic OS",
    description:
      "Explore all six Scholia Academic OS workspaces locally in your browser using fictional school and college scenarios."
  },
  "/pricing": {
    title: "Pricing & Plans | Scholia Academic OS",
    description:
      "Starter (Free), Institution, and Enterprise plans for schools and colleges. Security, MFA, RBAC, and privacy are always included."
  },
  "/developer": {
    title: "Davin Patel — Creator & Developer | Scholia Academic OS",
    description:
      "Meet Davin Patel, Creator & Developer of Scholia Academic OS. Better tools. Better experiences."
  },
  "/contact": {
    title: "Contact & Support Center | Scholia Academic OS",
    description:
      "Reach Scholia for institutional onboarding, pricing, technical support, bug reports, privacy requests, or responsible vulnerability disclosure."
  },
  "/help": {
    title: "User Guide & Help Center | Scholia Academic OS",
    description:
      "Searchable, step-by-step Scholia User Guide for administrators, principals, HODs, teachers, students, and parents—covering onboarding, MFA, attendance, marks, reports, and troubleshooting."
  },
  "/security": {
    title: "Security Overview | Scholia Academic OS",
    description:
      "Defense-in-depth architecture including OWASP scrypt hashing, AES-256-GCM TOTP MFA, HttpOnly CSRF-protected sessions, and deny-by-default RBAC."
  },
  "/privacy": {
    title: "Privacy Policy | Scholia Academic OS",
    description:
      "Transparent data inventory, essential cookies, consent-gated family access, and India DPDP Act/Rules context for Scholia Academic OS."
  },
  "/terms": {
    title: "Terms of Use | Scholia Academic OS",
    description:
      "Draft plain-language terms covering acceptable institutional use, credential security, public demo boundaries, and evaluation availability."
  },
  "/login": {
    title: "Sign in | Scholia Academic OS",
    description: "Sign in to your institution's Scholia Academic OS workspace.",
    noindex: true
  },
  "/register": {
    title: "Get Started | Scholia Academic OS",
    description: "Explore the instant demo, launch a private 7-day sample workspace, accept an invitation, or request genuine institutional onboarding.",
    noindex: true
  },
  "/reset-password": {
    title: "Password Recovery | Scholia Academic OS",
    description: "Redeem a single-use administrator-issued password reset token.",
    noindex: true
  }
};

function upsertMeta(selector: string, attrs: Record<string, string>) {
  let el = document.head.querySelector(selector);
  if (!el) {
    el = document.createElement("meta");
    document.head.appendChild(el);
  }
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, v);
  }
}

function RouteTitleManager() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    const exact = ROUTE_META[pathname];
    const isPrivate = pathname.startsWith("/platform");

    let title = exact?.title ?? "Scholia Academic OS — Education, connected.";
    if (pathname.startsWith("/platform/attendance")) title = "Attendance | Scholia";
    else if (pathname.startsWith("/platform/timetable")) title = "Timetable | Scholia";
    else if (pathname.startsWith("/platform/assessments")) title = "Exams & Marks | Scholia";
    else if (pathname.startsWith("/platform/assignments")) title = "Assignments | Scholia";
    else if (pathname.startsWith("/platform/leaves")) title = "Leave Requests | Scholia";
    else if (pathname.startsWith("/platform/notices")) title = "Notices | Scholia";
    else if (pathname.startsWith("/platform/calendar")) title = "Calendar | Scholia";
    else if (pathname.startsWith("/platform/reports")) title = "Reports | Scholia";
    else if (pathname.startsWith("/platform/account")) title = "Account Settings | Scholia";
    else if (pathname.startsWith("/platform")) title = "Workspace | Scholia Academic OS";

    const description =
      exact?.description ??
      "Scholia Academic OS — School and college management platform for educators, students, and families.";

    document.title = title;
    upsertMeta('meta[name="description"]', { name: "description", content: description });
    upsertMeta('meta[property="og:title"]', { property: "og:title", content: title });
    upsertMeta('meta[property="og:description"]', { property: "og:description", content: description });
    upsertMeta('meta[name="robots"]', {
      name: "robots",
      content: isPrivate || exact?.noindex ? "noindex, nofollow" : "index, follow"
    });

    const canonicalUrl = `${SITE_CONFIG.canonicalOrigin}${pathname === "/" ? "/" : pathname}`;
    let canonical = document.head.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement("link");
      canonical.setAttribute("rel", "canonical");
      document.head.appendChild(canonical);
    }
    canonical.setAttribute("href", canonicalUrl);

    if (hash) {
      const target = document.getElementById(hash.slice(1));
      if (target) {
        target.scrollIntoView();
        return;
      }
    }
    window.scrollTo(0, 0);
  }, [pathname, hash]);

  return null;
}

function RouteSoundObserver() {
  const { pathname } = useLocation();
  const { playCue } = usePreferences();
  const prevPathRef = useRef<string | null>(null);

  useEffect(() => {
    const prev = prevPathRef.current;
    prevPathRef.current = pathname;
    if (prev === null || prev === pathname) return;
    if (isSensitivePathname(pathname)) return;
    playCue("notice");
  }, [pathname, playCue]);

  return null;
}

export function App() {
  return (
    <>
      <RouteTitleManager />
      <RouteSoundObserver />
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          {/* Public SaaS website, interactive demo, creator, contact, trust & onboarding */}
          <Route path="/" element={<LandingPage />} />
          <Route path="/demo" element={<DemoPage />} />
          <Route path="/pricing" element={<PricingPage />} />
          <Route path="/developer" element={<DeveloperPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/help" element={<HelpPage />} />
          <Route path="/security" element={<SecurityPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="/terms" element={<TermsPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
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

          {/* Preserved bookmark redirects from earlier sample routes to isolated interactive demo */}
          <Route path="/app" element={<Navigate to="/demo" replace />} />
          <Route path="/dashboard" element={<Navigate to="/demo" replace />} />
          <Route path="/students" element={<Navigate to="/demo" replace />} />
          <Route path="/add" element={<Navigate to="/demo" replace />} />
          <Route path="/edit/:id" element={<Navigate to="/demo" replace />} />
          <Route path="/student/:id" element={<Navigate to="/demo" replace />} />

          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </>
  );
}

export default App;
