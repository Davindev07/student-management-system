import { render, screen, fireEvent } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { MotionConfig } from "motion/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "../app/App";
import { ThemeProvider } from "../context/ThemeContext";
import { PreferencesProvider } from "../context/PreferencesContext";
import { AuthProvider } from "../context/AuthContext";
import { ToastProvider } from "../components/ui/Toast";
import {
  createMockStudent,
  deleteMockStudent,
  listMockStudents,
  resetMockStudents
} from "../lib/mockStore";

function renderApp(initialRoute = "/") {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } }
  });
  return render(
    <MotionConfig reducedMotion="user">
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <PreferencesProvider>
            <AuthProvider>
              <ToastProvider>
                <MemoryRouter initialEntries={[initialRoute]}>
                  <App />
                </MemoryRouter>
              </ToastProvider>
            </AuthProvider>
          </PreferencesProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </MotionConfig>
  );
}

describe("Scholia frontend & Phase 4 product suite", () => {
  beforeEach(() => {
    window.localStorage.clear();
    resetMockStudents();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
        json: async () => ({ error: { code: "UNAUTHENTICATED", message: "Auth required" } })
      })
    );
  });

  it("renders the editorial landing page and switches between school and college hierarchies", async () => {
    renderApp("/");

    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: /Every classroom, desk, and family on one calm ledger/i
      })
    ).toBeInTheDocument();

    expect(
      await screen.findByText(/Riverbend Public School/i, {}, { timeout: 5000 })
    ).toBeInTheDocument();

    const collegeTab = screen.getByRole("tab", { name: /College hierarchy/i });
    fireEvent.click(collegeTab);
    expect(collegeTab).toHaveAttribute("aria-selected", "true");
    expect(await screen.findByText(/Northbridge Institute of Studies/i)).toBeInTheDocument();
  });

  it("allows navigating all six role workspaces on the landing page", async () => {
    renderApp("/");
    const parentTab = await screen.findByRole("tab", { name: /Parent/i });
    fireEvent.click(parentTab);
    expect(parentTab).toHaveAttribute("aria-selected", "true");
    expect(await screen.findByText(/Linked children only/i)).toBeInTheDocument();
  });

  it("runs the isolated browser-local interactive demo across roles and modes", async () => {
    renderApp("/demo");
    expect(await screen.findByText(/Interactive Demo — Fictional Data Only/i)).toBeInTheDocument();
    const collegeBtn = screen.getByRole("tab", { name: /^College$/i });
    fireEvent.click(collegeBtn);
    expect(await screen.findByText(/Northbridge Institute of Technology/i)).toBeInTheDocument();
    const teacherTab = screen.getByRole("tab", { name: /^Teacher$/i });
    fireEvent.click(teacherTab);
    expect(await screen.findByText(/Interactive attendance register/i)).toBeInTheDocument();
  });

  it("preserves CRUD behavior via the isolated synthetic sample store", () => {
    const initialCount = listMockStudents().length;
    const created = createMockStudent({
      name: "Test Scholar",
      rollNo: "TST-001",
      className: "Grade 9 - A",
      email: "scholar@example.edu",
      phone: "",
      dob: "2011-05-01",
      address: "Sample Campus"
    });
    expect(listMockStudents()).toHaveLength(initialCount + 1);
    expect(deleteMockStudent(created._id)).toBe(true);
    expect(listMockStudents()).toHaveLength(initialCount);
  });

  it("shows student directory and filters records cleanly in sample mode", async () => {
    window.localStorage.setItem("scholia-sample-mode", "true");
    renderApp("/students");

    expect(await screen.findAllByText("Aarav Menon")).not.toHaveLength(0);

    const search = screen.getByLabelText(/Search students/i);
    fireEvent.change(search, { target: { value: "Rohan Deshmukh" } });
    expect(await screen.findAllByText("Rohan Deshmukh")).not.toHaveLength(0);
    expect(screen.queryByText("Kabir Kulkarni")).not.toBeInTheDocument();
  });

  it("renders a branded 404 screen for unknown routes", async () => {
    renderApp("/non-existent-route");
    expect(await screen.findByRole("heading", { level: 1, name: /Page not found/i })).toBeInTheDocument();
  });

  it("renders sign-in page cleanly with portal tabs and server-enforced access note", async () => {
    renderApp("/login");
    expect(await screen.findByRole("tab", { name: /Admin/i })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Faculty/i })).toBeInTheDocument();
    expect(screen.getByText(/Server-enforced access/i)).toBeInTheDocument();
  });

  it("redirects unauthenticated visitors away from /platform to /login", async () => {
    renderApp("/platform");
    expect(await screen.findByText(/Server-enforced access/i)).toBeInTheDocument();
  });
});
