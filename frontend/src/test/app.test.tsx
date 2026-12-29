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

describe("Scholia Academic OS public & platform experience", () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
        json: async () => ({ error: { code: "UNAUTHENTICATED", message: "Auth required" } })
      })
    );
  });

  it("renders the editorial SaaS homepage and switches between school and college hierarchies", async () => {
    renderApp("/");

    expect(
      await screen.findByRole("heading", { level: 1, name: /Education, connected\./i })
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
    const parentTab = await screen.findByRole("tab", { name: /Parent/i }, { timeout: 5000 });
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

  it("redirects legacy sample routes cleanly to /demo", async () => {
    renderApp("/students");
    expect(await screen.findByText(/Interactive Demo — Fictional Data Only/i)).toBeInTheDocument();
  });

  it("renders the standalone creator page with verified identity and sound opt-in control", async () => {
    renderApp("/developer");
    expect(
      await screen.findByRole("heading", { level: 1, name: /Better tools\. Better experiences\./i })
    ).toBeInTheDocument();
    expect(screen.getAllByText(/Davin Patel/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/davinpatel\.work@gmail\.com/i).length).toBeGreaterThan(0);
    const soundBtn = screen.getByRole("button", { name: /Sound off/i });
    expect(soundBtn).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(soundBtn);
    expect(screen.getByRole("button", { name: /Sound on/i })).toHaveAttribute("aria-pressed", "true");
  });

  it("renders contact center with tailored mailto categories and bug report guidance", async () => {
    renderApp("/contact?category=bug");
    expect(
      await screen.findByRole("heading", { level: 1, name: /Contact & support center/i })
    ).toBeInTheDocument();
    expect(await screen.findByText(/Scholia — Bug Report/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Expected behavior/i)).toBeInTheDocument();
    const draftLink = screen.getByRole("link", { name: /Open email draft/i });
    expect(draftLink).toHaveAttribute("href", expect.stringContaining("mailto:davinpatel.work@gmail.com"));
  });

  it("renders pricing, trust pages, and invitation onboarding honestly", async () => {
    renderApp("/pricing");
    expect(
      await screen.findByRole("heading", { level: 1, name: /Pricing & proposed institutional plans/i })
    ).toBeInTheDocument();
    expect(screen.getByText(/Security is never paywalled/i)).toBeInTheDocument();

    renderApp("/register");
    expect(await screen.findByRole("heading", { level: 1, name: /Join Scholia/i })).toBeInTheDocument();

    renderApp("/privacy");
    expect(await screen.findByRole("heading", { level: 1, name: /Privacy policy/i })).toBeInTheDocument();
    expect(screen.getByText(/November 13–14, 2025/i)).toBeInTheDocument();
  });

  it("renders sign-in page cleanly without developer jargon and protects /platform", async () => {
    renderApp("/login");
    expect(await screen.findByRole("heading", { level: 1, name: /Faculty & Teaching Staff/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Join with an invitation/i })).toHaveAttribute("href", "/register");
    expect(document.body.textContent).not.toMatch(/npm run dev:ts/i);

    renderApp("/platform");
    expect(await screen.findByRole("heading", { level: 1, name: /Faculty & Teaching Staff/i })).toBeInTheDocument();
  });

  it("renders a branded 404 screen for unknown routes", async () => {
    renderApp("/does-not-exist");
    expect(await screen.findByRole("heading", { name: /Page not found/i })).toBeInTheDocument();
  });

  it("synthesizes Web Audio cues synchronously inside the user gesture on opt-in and Test sound", async () => {
    let oscStarted = 0;
    let resumeCalls = 0;
    let maxPeakGain = 0;

    class MockAudioContext {
      state = "suspended";
      currentTime = 0;
      destination = {};
      resume() {
        resumeCalls += 1;
        this.state = "running";
        return Promise.resolve();
      }
      close() {
        this.state = "closed";
        return Promise.resolve();
      }
      createGain() {
        return {
          gain: {
            setValueAtTime: (v: number) => {
              if (v > maxPeakGain) maxPeakGain = v;
            },
            linearRampToValueAtTime: (v: number) => {
              if (v > maxPeakGain) maxPeakGain = v;
            },
            exponentialRampToValueAtTime: () => {}
          },
          connect: () => {}
        };
      }
      createOscillator() {
        return {
          type: "sine",
          frequency: {
            setValueAtTime: () => {},
            exponentialRampToValueAtTime: () => {}
          },
          connect: () => {},
          start: () => {
            oscStarted += 1;
          },
          stop: () => {}
        };
      }
    }

    vi.stubGlobal("AudioContext", MockAudioContext);
    renderApp("/developer");

    const [testBtn] = await screen.findAllByRole("button", { name: /Test sound/i });
    fireEvent.click(testBtn);
    expect(resumeCalls).toBeGreaterThanOrEqual(1);
    await vi.waitFor(() => expect(oscStarted).toBeGreaterThanOrEqual(2));
    expect(maxPeakGain).toBeGreaterThan(0.05);

    const prevOsc = oscStarted;
    const soundBtn = screen.getByRole("button", { name: /Sound off/i });
    fireEvent.click(soundBtn);
    expect(screen.getByRole("button", { name: /Sound on/i })).toHaveAttribute("aria-pressed", "true");
    expect(oscStarted).toBeGreaterThan(prevOsc);
  });
});
