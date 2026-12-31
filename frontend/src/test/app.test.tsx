import { render, screen, fireEvent } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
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

  it("runs the isolated browser-local interactive demo shell across roles and modes", async () => {
    renderApp("/demo");
    expect(await screen.findByText(/Willowbrook Public School/i)).toBeInTheDocument();
    const collegeBtn = screen.getByRole("tab", { name: /^College$/i });
    fireEvent.click(collegeBtn);
    expect(await screen.findByText(/Northbridge Institute of Technology/i)).toBeInTheDocument();
    expect((await screen.findAllByText(/Data Structures/i)).length).toBeGreaterThan(0);
    const markAbsent = screen.getByRole("button", { name: /Mark Aarav Kulkarni absent/i });
    fireEvent.click(markAbsent);
    expect(markAbsent).toHaveAttribute("aria-pressed", "true");
  });

  it("redirects legacy sample routes cleanly to /demo", async () => {
    renderApp("/students");
    expect(await screen.findByText(/Willowbrook Public School/i)).toBeInTheDocument();
  });

  it("renders the standalone creator page with verified identity and sound opt-in control", async () => {
    renderApp("/developer");
    expect(
      await screen.findByRole("heading", { level: 1, name: /Better tools\. Better experiences\./i })
    ).toBeInTheDocument();
    expect(screen.getAllByText(/Davin Patel/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/davinpatel\.work@gmail\.com/i).length).toBeGreaterThan(0);
    const [soundBtn] = screen.getAllByRole("button", { name: /Sound off/i });
    expect(soundBtn).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(soundBtn);
    expect(screen.getAllByRole("button", { name: /Sound on/i })[0]).toHaveAttribute("aria-pressed", "true");
  });

  it("renders contact center with tailored mailto categories and bug report guidance", async () => {
    renderApp("/contact?category=bug");
    expect(
      await screen.findByRole("heading", { level: 1, name: /Contact & support/i })
    ).toBeInTheDocument();
    expect(await screen.findByText(/Scholia — Bug Report/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Expected behavior/i)).toBeInTheDocument();
    const draftLink = screen.getByRole("link", { name: /Open email draft/i });
    expect(draftLink).toHaveAttribute("href", expect.stringContaining("mailto:davinpatel.work@gmail.com"));
  });

  it("renders pricing matrix, trust pages, and invitation onboarding honestly", async () => {
    renderApp("/pricing");
    expect(
      await screen.findByRole("heading", { level: 1, name: /Pricing & proposed institutional plans/i })
    ).toBeInTheDocument();
    expect(screen.getByText(/Security is never paywalled/i)).toBeInTheDocument();

    renderApp("/register");
    expect(await screen.findByRole("heading", { level: 1, name: /Start exploring Scholia/i })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Create sample workspace/i })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Accept invitation/i })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Real institution/i })).toBeInTheDocument();
    expect(screen.getByText(/Dr\. Ananya Mehta/i)).toBeInTheDocument();
    expect(screen.getByText(/Aarav Joshi/i)).toBeInTheDocument();

    renderApp("/privacy");
    expect(await screen.findByRole("heading", { level: 1, name: /Privacy policy/i }, { timeout: 6000 })).toBeInTheDocument();
    expect(screen.getByText(/November 13–14, 2025/i)).toBeInTheDocument();
  });

  it("renders sign-in page cleanly without developer jargon and protects /platform", async () => {
    renderApp("/login");
    expect(await screen.findByRole("heading", { level: 1, name: /Faculty & Teaching Staff/i }, { timeout: 6000 })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Join with an invitation/i })).toHaveAttribute("href", "/register");
    expect(document.body.textContent).not.toMatch(/npm run dev:ts/i);

    renderApp("/platform");
    expect(await screen.findByRole("heading", { level: 1, name: /Faculty & Teaching Staff/i }, { timeout: 6000 })).toBeInTheDocument();
  });

  it("renders a branded 404 screen for unknown routes", async () => {
    renderApp("/does-not-exist");
    expect(await screen.findByRole("heading", { name: /Page not found/i })).toBeInTheDocument();
  });

  it("unlocks Web Audio with a single resume and 1-sample buffer, plays cues audibly, and reports live status", async () => {
    let oscStarted = 0;
    let resumeCalls = 0;
    let unlockBuffers = 0;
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
      createBuffer() {
        return { length: 1 };
      }
      createBufferSource() {
        return {
          buffer: null,
          onended: null,
          connect: () => {},
          disconnect: () => {},
          start: () => {
            unlockBuffers += 1;
          },
          stop: () => {}
        };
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
            exponentialRampToValueAtTime: () => {},
            cancelScheduledValues: () => {}
          },
          connect: () => {},
          disconnect: () => {}
        };
      }
      createOscillator() {
        return {
          type: "sine",
          onended: null,
          frequency: {
            setValueAtTime: () => {},
            exponentialRampToValueAtTime: () => {}
          },
          connect: () => {},
          disconnect: () => {},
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
    await vi.waitFor(() => expect(oscStarted).toBeGreaterThanOrEqual(2));
    expect(resumeCalls).toBe(1);
    expect(unlockBuffers).toBe(1);
    expect(maxPeakGain).toBeGreaterThan(0.2);
    expect(await screen.findAllByText(/Played confirm chime/i)).not.toHaveLength(0);

    const prevOsc = oscStarted;
    const [soundBtn] = screen.getAllByRole("button", { name: /Sound off/i });
    fireEvent.click(soundBtn);
    expect(screen.getAllByRole("button", { name: /Sound on/i })[0]).toHaveAttribute("aria-pressed", "true");
    await vi.waitFor(() => expect(oscStarted).toBeGreaterThan(prevOsc));
  });

  it("falls back to HTMLAudioElement WAV playback when Web Audio is unavailable", async () => {
    const playedSrcs: string[] = [];
    vi.stubGlobal("AudioContext", undefined);
    class MockAudio {
      src: string;
      volume = 1;
      currentTime = 0;
      preload = "";
      playsInline = false;
      constructor(src: string) {
        this.src = src;
      }
      setAttribute() {}
      play() {
        playedSrcs.push(this.src);
        return Promise.resolve();
      }
    }
    vi.stubGlobal("Audio", MockAudio);
    renderApp("/developer");

    const [testBtn] = await screen.findAllByRole("button", { name: /Test sound/i });
    fireEvent.click(testBtn);
    await vi.waitFor(() => expect(playedSrcs).toContain("/sounds/confirm.wav"));
    expect(await screen.findAllByText(/Played confirm chime/i)).not.toHaveLength(0);
  });

  it("wires real website interactions (tabs, theme, buttons, dialogs, sound popover) while keeping auth silent and preventing duplicate cues", async () => {
    const oscStarts: number[] = [];

    class TrackingAudioContext {
      state = "running";
      currentTime = 0;
      destination = {};
      resume() {
        return Promise.resolve();
      }
      close() {
        this.state = "closed";
        return Promise.resolve();
      }
      createBuffer() {
        return { length: 1 };
      }
      createBufferSource() {
        return { buffer: null, onended: null, connect: () => {}, disconnect: () => {}, start: () => {}, stop: () => {} };
      }
      createGain() {
        return {
          gain: { setValueAtTime: () => {}, linearRampToValueAtTime: () => {}, exponentialRampToValueAtTime: () => {}, cancelScheduledValues: () => {} },
          connect: () => {},
          disconnect: () => {}
        };
      }
      createOscillator() {
        return {
          type: "sine",
          onended: null,
          frequency: { setValueAtTime: () => {}, exponentialRampToValueAtTime: () => {} },
          connect: () => {},
          disconnect: () => {},
          start: () => { oscStarts.push(Date.now()); },
          stop: () => {}
        };
      }
    }

    vi.stubGlobal("AudioContext", TrackingAudioContext);
    const { unmount } = renderApp("/");

    // Default silence: clicking a tab before opting in fires ZERO cues
    const collegeTab = await screen.findByRole("tab", { name: /College hierarchy/i }, { timeout: 5000 });
    fireEvent.click(collegeTab);
    expect(oscStarts).toHaveLength(0);

    // Open discoverable navbar Sound settings popover & enable Interaction cues
    const soundSettingsBtn = screen.getByRole("button", { name: /Sound settings \(muted\)/i });
    fireEvent.click(soundSettingsBtn);
    const interactionCheckbox = await screen.findByRole("checkbox", { name: /Interaction cues/i });
    fireEvent.click(interactionCheckbox);
    expect(oscStarts.length).toBe(2); // 1 primary + 1 overtone

    // Theme toggle triggers exactly 1 cue pair (no double-firing via global bridge)
    const countBeforeTheme = oscStarts.length;
    await new Promise((r) => setTimeout(r, 140));
    fireEvent.click(screen.getByRole("button", { name: /Switch to dark theme/i }));
    expect(oscStarts.length - countBeforeTheme).toBe(2);

    // Switching back to School hierarchy tab triggers exactly 1 cue pair
    const countBeforeTab = oscStarts.length;
    await new Promise((r) => setTimeout(r, 140));
    fireEvent.click(screen.getByRole("tab", { name: /School hierarchy/i }));
    expect(oscStarts.length - countBeforeTab).toBe(2);

    // Independent scroll cues toggle & volume work separately
    const scrollCheckbox = screen.getByRole("checkbox", { name: /Scroll section cues/i });
    fireEvent.click(scrollCheckbox);
    expect(scrollCheckbox).toBeChecked();
    expect(window.localStorage.getItem("scholia-scroll-sound-enabled")).toBe("true");
    const scrollSlider = screen.getByLabelText(/Scroll cue volume/i);
    fireEvent.change(scrollSlider, { target: { value: "0.3" } });
    expect(window.localStorage.getItem("scholia-scroll-sound-volume")).toBe("0.30");

    // Auth route (/login) stays strictly silent even when sound is opted in
    unmount();
    renderApp("/login");
    const loginCountBefore = oscStarts.length;
    await new Promise((r) => setTimeout(r, 140));
    const adminPortalTab = await screen.findByRole("tab", { name: /^Admin$/i }, { timeout: 8000 });
    fireEvent.click(adminPortalTab);
    expect(oscStarts.length - loginCountBefore).toBe(0);
  }, 15000);

  it("renders the searchable Scholia User Guide with role hubs, clickable links, FAQs, and skippable quick start", async () => {
    renderApp("/help");
    expect(
      await screen.findByRole("heading", { level: 1, name: /Scholia User Guide/i })
    ).toBeInTheDocument();

    // Quick start skip & reopen persists cleanly
    const skipBtn = screen.getByRole("button", { name: /Skip & hide/i });
    fireEvent.click(skipBtn);
    expect(screen.getByRole("button", { name: /Show quick start comparison/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Show quick start comparison/i }));
    expect(screen.getByText(/New to Scholia\? Three ways to start/i)).toBeInTheDocument();

    // Live search filters topics & shows honest count
    const searchInput = screen.getByLabelText(/Search the Scholia User Guide/i);
    fireEvent.change(searchInput, { target: { value: "recovery codes" } });
    expect(screen.getByRole("heading", { name: /Two-factor authentication/i })).toBeInTheDocument();
    expect(screen.getByText(/topic.*FAQ.*found/i)).toBeInTheDocument();

    // Clear search & verify single unified Contact support button CTA
    fireEvent.click(screen.getByRole("button", { name: /Clear search/i }));
    expect(screen.getByRole("heading", { name: /Who can do what/i })).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: /^Contact support$/i })).toHaveLength(1);
  });

  it("supports show/hide password toggle on /login and updates tab title on /register", async () => {
    const { unmount } = renderApp("/login");
    const pwInput = await screen.findByLabelText(/^Password/i);
    expect(pwInput).toHaveAttribute("type", "password");
    const toggleBtn = screen.getByRole("button", { name: /Show password/i });
    fireEvent.click(toggleBtn);
    expect(pwInput).toHaveAttribute("type", "text");
    fireEvent.click(screen.getByRole("button", { name: /Hide password/i }));
    expect(pwInput).toHaveAttribute("type", "password");
    unmount();

    renderApp("/register");
    await screen.findByRole("heading", { level: 1, name: /Start exploring Scholia/i });
    expect(document.title).toMatch(/Try Sample Workspace/i);
    fireEvent.click(screen.getByRole("tab", { name: /Accept invitation/i }));
    expect(document.title).toMatch(/Accept Invitation/i);
    expect(screen.getByText(/Where do I get an invite code\?/i)).toBeInTheDocument();
  });
});
