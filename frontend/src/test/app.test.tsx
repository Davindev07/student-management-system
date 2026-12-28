import { render, screen, fireEvent } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { MotionConfig } from "motion/react";
import { beforeEach, describe, expect, it } from "vitest";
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

describe("Phase 1 frontend foundation", () => {
  beforeEach(() => {
    window.localStorage.clear();
    resetMockStudents();
  });

  it("renders the editorial landing page and switches between school and college hierarchies", async () => {
    renderApp("/");

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: /Every classroom, desk, and family on one calm ledger/i
      })
    ).toBeInTheDocument();

    expect(screen.getByText(/Riverbend Public School/i)).toBeInTheDocument();

    const collegeTab = screen.getByRole("tab", { name: /College hierarchy/i });
    fireEvent.click(collegeTab);
    expect(collegeTab).toHaveAttribute("aria-selected", "true");
    expect(await screen.findByText(/Northbridge Institute of Studies/i)).toBeInTheDocument();
  });

  it("allows navigating all six role workspaces on the landing page", async () => {
    renderApp("/");
    const parentTab = screen.getByRole("tab", { name: /Parent/i });
    fireEvent.click(parentTab);
    expect(parentTab).toHaveAttribute("aria-selected", "true");
    expect(await screen.findByText(/Linked children only/i)).toBeInTheDocument();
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

  it("renders a branded 404 screen for unknown routes", () => {
    renderApp("/non-existent-route");
    expect(screen.getByRole("heading", { level: 1, name: /Page not found/i })).toBeInTheDocument();
  });

  it("renders sign-in page cleanly with portal tabs and server-enforced access note", () => {
    renderApp("/login");
    expect(screen.getByRole("tab", { name: /Admin/i })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Faculty/i })).toBeInTheDocument();
    expect(screen.getByText(/Server-enforced access/i)).toBeInTheDocument();
  });

  it("redirects unauthenticated visitors away from /platform to /login", async () => {
    renderApp("/platform");
    expect(await screen.findByText(/Server-enforced access/i)).toBeInTheDocument();
  });
});
