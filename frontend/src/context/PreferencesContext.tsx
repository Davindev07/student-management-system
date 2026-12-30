import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";

export type SoundCue = "confirm" | "copy" | "toggle" | "notice" | "error" | "section";
export type ReducedMotionPref = "system" | "reduce" | "no-preference";
export type TableDensity = "comfortable" | "compact";
export type SoundPlaybackStatus = "idle" | "played" | "blocked" | "muted";

interface PreferencesContextValue {
  soundEnabled: boolean;
  setSoundEnabled: (next: boolean) => void;
  toggleSoundWithFeedback: () => boolean;
  scrollSoundEnabled: boolean;
  setScrollSoundEnabled: (next: boolean) => void;
  toggleScrollSoundWithFeedback: () => boolean;
  soundVolume: number;
  setSoundVolume: (next: number) => void;
  scrollSoundVolume: number;
  setScrollSoundVolume: (next: number) => void;
  reducedMotion: ReducedMotionPref;
  setReducedMotion: (next: ReducedMotionPref) => void;
  tableDensity: TableDensity;
  setTableDensity: (next: TableDensity) => void;
  playCue: (cue: SoundCue, options?: { sensitive?: boolean }) => void;
  playTestCue: () => void;
  playScrollTestCue: () => void;
  lastSoundStatus: SoundPlaybackStatus;
  lastSoundMessage: string;
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

const SOUND_KEY = "scholia-sound-enabled";
const SCROLL_SOUND_KEY = "scholia-scroll-sound-enabled";
const VOLUME_KEY = "scholia-sound-volume";
const SCROLL_VOLUME_KEY = "scholia-scroll-sound-volume";
const VOLUME_VERSION_KEY = "scholia-sound-volume-v2";
const MOTION_KEY = "scholia-reduced-motion";
const DENSITY_KEY = "scholia-table-density";

const DEFAULT_VOLUME = 0.65;
const DEFAULT_SCROLL_VOLUME = 0.45;
const CUE_COOLDOWN_MS = 120;
const GLOBAL_MIN_GAP_MS = 65;
const SECTION_COOLDOWN_MS = 1800;

const CUE_ASSETS: Record<SoundCue, string> = {
  confirm: "/sounds/confirm.wav",
  copy: "/sounds/copy.wav",
  toggle: "/sounds/toggle.wav",
  notice: "/sounds/notice.wav",
  error: "/sounds/error.wav",
  section: "/sounds/section.wav"
};

const SENSITIVE_PATHS = ["/login", "/register", "/reset-password"];
const SENSITIVE_TEXT_RE = /\b(password|mfa|totp|authenticator|recovery\s+code|revoke\s+all|disable\s+mfa)\b/i;

export function isSensitivePathname(pathname: string): boolean {
  return SENSITIVE_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

export function isSensitiveMessage(message: string): boolean {
  return SENSITIVE_TEXT_RE.test(message);
}

function isSensitiveInteractionTarget(el: Element): boolean {
  if (typeof window !== "undefined" && isSensitivePathname(window.location.pathname)) {
    return true;
  }
  if (el.closest("[data-sound-sensitive='true']")) return true;
  if (el instanceof HTMLInputElement && el.type === "password") return true;
  const label = `${el.getAttribute("aria-label") ?? ""} ${el.textContent ?? ""}`.trim();
  if (SENSITIVE_TEXT_RE.test(label)) return true;
  return false;
}

function readInitialBool(key: string): boolean {
  try {
    return window.localStorage.getItem(key) === "true";
  } catch {
    return false;
  }
}

function readInitialVolume(key: string, fallback: number, migrateZero: boolean): number {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return fallback;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed < 0 || parsed > 1) return fallback;
    if (migrateZero && parsed === 0 && window.localStorage.getItem(VOLUME_VERSION_KEY) !== "1") {
      window.localStorage.setItem(key, fallback.toFixed(2));
      window.localStorage.setItem(VOLUME_VERSION_KEY, "1");
      return fallback;
    }
    return parsed;
  } catch {
    return fallback;
  }
}

function readInitialMotion(): ReducedMotionPref {
  try {
    const raw = window.localStorage.getItem(MOTION_KEY);
    if (raw === "reduce" || raw === "no-preference") return raw;
    return "system";
  } catch {
    return "system";
  }
}

function readInitialDensity(): TableDensity {
  try {
    return window.localStorage.getItem(DENSITY_KEY) === "compact" ? "compact" : "comfortable";
  } catch {
    return "comfortable";
  }
}

function applyDocumentPreferences(reducedMotion: ReducedMotionPref, tableDensity: TableDensity): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  if (reducedMotion === "system") {
    root.removeAttribute("data-reduced-motion");
  } else {
    root.setAttribute("data-reduced-motion", reducedMotion);
  }
  root.setAttribute("data-density", tableDensity);
}

/**
 * Hints iOS 16.4+ Safari to route explicit opt-in UI sound cues through the playback
 * audio session so the hardware Ring/Silent switch does not silently suppress cues.
 */
function configureAudioSession(): void {
  try {
    const nav = navigator as Navigator & { audioSession?: { type: string } };
    if (nav.audioSession && nav.audioSession.type !== "playback") {
      nav.audioSession.type = "playback";
    }
  } catch {
    // Unsupported browser — continue gracefully
  }
}

/**
 * Plays a 1-sample silent buffer synchronously inside the user gesture to satisfy
 * iOS Safari / mobile Chrome Web Audio unlock requirements.
 */
function unlockWithSilentBuffer(ctx: AudioContext): void {
  try {
    if (typeof ctx.createBuffer !== "function" || typeof ctx.createBufferSource !== "function") return;
    const buffer = ctx.createBuffer(1, 1, 22050);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(ctx.destination);
    src.start(0);
  } catch {
    // Proceed cleanly to synth/WAV fallback
  }
}

// Track active playback at module scope to prevent overlapping cues cleanly
let activePrimaryOsc: OscillatorNode | null = null;
let activeOvertoneOsc: OscillatorNode | null = null;
let activeHtmlAudio: HTMLAudioElement | null = null;

function stopActivePlayback(): void {
  if (activePrimaryOsc) {
    try {
      activePrimaryOsc.stop();
      activePrimaryOsc.disconnect();
    } catch {
      // Ignore already-stopped nodes
    }
    activePrimaryOsc = null;
  }
  if (activeOvertoneOsc) {
    try {
      activeOvertoneOsc.stop();
      activeOvertoneOsc.disconnect();
    } catch {
      // Ignore already-stopped nodes
    }
    activeOvertoneOsc = null;
  }
  if (activeHtmlAudio) {
    try {
      activeHtmlAudio.pause();
      activeHtmlAudio.currentTime = 0;
    } catch {
      // Ignore
    }
    activeHtmlAudio = null;
  }
}

/**
 * Original procedural Web Audio cue synthesizer matched in loudness to the bundled
 * /sounds/*.wav assets. Disconnects all nodes on completion and prevents overlap.
 */
function synthesizeCue(ctx: AudioContext, cue: SoundCue, volume: number): boolean {
  stopActivePlayback();
  const peak = Math.max(0.06, Math.min(1, volume) * (cue === "section" ? 0.24 : 0.34));
  const now = ctx.currentTime;

  const master = ctx.createGain();
  master.gain.setValueAtTime(0.0001, now);
  master.gain.linearRampToValueAtTime(peak, now + 0.008);
  master.connect(ctx.destination);

  const primary = ctx.createOscillator();
  const overtone = ctx.createOscillator();
  const overtoneGain = ctx.createGain();

  primary.type = "triangle";
  overtone.type = "sine";
  overtoneGain.gain.setValueAtTime(0.28, now);

  let stopAfter: number;

  if (cue === "confirm") {
    primary.frequency.setValueAtTime(523.25, now); // C5
    primary.frequency.exponentialRampToValueAtTime(659.25, now + 0.075); // E5
    overtone.frequency.setValueAtTime(1046.5, now);
    overtone.frequency.exponentialRampToValueAtTime(1318.5, now + 0.075);
    master.gain.exponentialRampToValueAtTime(0.0005, now + 0.24);
    stopAfter = 0.26;
  } else if (cue === "copy") {
    primary.frequency.setValueAtTime(659.25, now);
    primary.frequency.exponentialRampToValueAtTime(987.77, now + 0.06);
    overtone.frequency.setValueAtTime(1318.5, now);
    overtone.frequency.exponentialRampToValueAtTime(1975.53, now + 0.06);
    master.gain.exponentialRampToValueAtTime(0.0005, now + 0.19);
    stopAfter = 0.21;
  } else if (cue === "toggle") {
    primary.frequency.setValueAtTime(440, now);
    primary.frequency.exponentialRampToValueAtTime(554.37, now + 0.055);
    overtone.frequency.setValueAtTime(880, now);
    master.gain.exponentialRampToValueAtTime(0.0005, now + 0.16);
    stopAfter = 0.18;
  } else if (cue === "notice") {
    primary.frequency.setValueAtTime(493.88, now);
    overtone.frequency.setValueAtTime(987.77, now);
    master.gain.exponentialRampToValueAtTime(0.0005, now + 0.22);
    stopAfter = 0.24;
  } else if (cue === "section") {
    primary.frequency.setValueAtTime(293.66, now); // D4 warm wooden page-turn resonance
    overtone.frequency.setValueAtTime(587.33, now);
    overtoneGain.gain.setValueAtTime(0.14, now);
    master.gain.exponentialRampToValueAtTime(0.0005, now + 0.17);
    stopAfter = 0.19;
  } else {
    primary.frequency.setValueAtTime(329.63, now);
    primary.frequency.exponentialRampToValueAtTime(261.63, now + 0.11);
    overtone.frequency.setValueAtTime(659.25, now);
    overtoneGain.gain.setValueAtTime(0.16, now);
    master.gain.exponentialRampToValueAtTime(0.0005, now + 0.23);
    stopAfter = 0.25;
  }

  primary.connect(master);
  overtone.connect(overtoneGain);
  overtoneGain.connect(master);

  activePrimaryOsc = primary;
  activeOvertoneOsc = overtone;

  primary.onended = () => {
    if (activePrimaryOsc === primary) activePrimaryOsc = null;
    if (activeOvertoneOsc === overtone) activeOvertoneOsc = null;
    try {
      primary.disconnect();
      overtone.disconnect();
      overtoneGain.disconnect();
      master.disconnect();
    } catch {
      // Ignore cleanup errors
    }
  };

  primary.start(now);
  overtone.start(now);
  primary.stop(now + stopAfter);
  overtone.stop(now + stopAfter);
  return true;
}

const wavCache: Partial<Record<SoundCue, HTMLAudioElement>> = {};

function preloadWav(cue: SoundCue): HTMLAudioElement | null {
  try {
    if (typeof Audio === "undefined") return null;
    let el = wavCache[cue];
    if (!el) {
      el = new Audio(CUE_ASSETS[cue]);
      el.preload = "auto";
      el.setAttribute("playsinline", "true");
      wavCache[cue] = el;
    }
    return el;
  } catch {
    return null;
  }
}

async function playCachedWav(cue: SoundCue, volume: number): Promise<boolean> {
  try {
    const el = preloadWav(cue);
    if (!el) return false;
    stopActivePlayback();
    el.currentTime = 0;
    el.volume = Math.max(0.05, Math.min(1, volume));
    activeHtmlAudio = el;
    const res = el.play();
    if (res && typeof res.then === "function") {
      await res;
    }
    return true;
  } catch {
    return false;
  }
}

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [soundEnabled, setSoundState] = useState<boolean>(() => readInitialBool(SOUND_KEY));
  const [scrollSoundEnabled, setScrollSoundState] = useState<boolean>(() => readInitialBool(SCROLL_SOUND_KEY));
  const [soundVolume, setVolumeState] = useState<number>(() => readInitialVolume(VOLUME_KEY, DEFAULT_VOLUME, true));
  const [scrollSoundVolume, setScrollVolumeState] = useState<number>(() =>
    readInitialVolume(SCROLL_VOLUME_KEY, DEFAULT_SCROLL_VOLUME, false)
  );
  const [lastSoundStatus, setLastSoundStatus] = useState<SoundPlaybackStatus>("idle");
  const [lastSoundMessage, setLastSoundMessage] = useState<string>("");
  const [reducedMotion, setMotionState] = useState<ReducedMotionPref>(() => readInitialMotion());
  const [tableDensity, setDensityState] = useState<TableDensity>(() => readInitialDensity());

  const soundEnabledRef = useRef<boolean>(soundEnabled);
  const scrollSoundEnabledRef = useRef<boolean>(scrollSoundEnabled);
  const soundVolumeRef = useRef<number>(soundVolume);
  const scrollSoundVolumeRef = useRef<number>(scrollSoundVolume);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const unlockedRef = useRef<boolean>(false);
  const lastCueTimeRef = useRef<Partial<Record<SoundCue, number>>>({});
  const lastGlobalCueTimeRef = useRef<number>(0);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    scrollSoundEnabledRef.current = scrollSoundEnabled;
  }, [scrollSoundEnabled]);

  useEffect(() => {
    soundVolumeRef.current = soundVolume;
  }, [soundVolume]);

  useEffect(() => {
    scrollSoundVolumeRef.current = scrollSoundVolume;
  }, [scrollSoundVolume]);

  // Preload local WAV assets once user opts in (zero initial-load network cost)
  useEffect(() => {
    if (!soundEnabled) return;
    (["confirm", "copy", "toggle", "notice", "error"] as SoundCue[]).forEach(preloadWav);
    if (scrollSoundEnabled) preloadWav("section");
  }, [soundEnabled, scrollSoundEnabled]);

  useEffect(() => {
    applyDocumentPreferences(reducedMotion, tableDensity);
  }, [reducedMotion, tableDensity]);

  useEffect(() => {
    return () => {
      stopActivePlayback();
      if (audioCtxRef.current) {
        void audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
      for (const k of Object.keys(wavCache) as SoundCue[]) {
        delete wavCache[k];
      }
    };
  }, []);

  const reportStatus = useCallback((status: SoundPlaybackStatus, message: string) => {
    setLastSoundStatus(status);
    setLastSoundMessage(message);
  }, []);

  const tryWavFallback = useCallback(
    (cue: SoundCue, volume: number): Promise<boolean> => playCachedWav(cue, volume),
    []
  );

  const ensureContext = useCallback((): AudioContext | null => {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      if (!audioCtxRef.current || audioCtxRef.current.state === "closed") {
        audioCtxRef.current = new AudioCtx();
        unlockedRef.current = false;
      }
      return audioCtxRef.current;
    } catch {
      return null;
    }
  }, []);

  const fireCue = useCallback(
    (cue: SoundCue, volume: number, explicitFeedback = false) => {
      const clampedVol = Math.max(0, Math.min(1, volume));
      if (clampedVol <= 0) {
        if (explicitFeedback) {
          reportStatus("muted", "Volume is set to 0%. Raise the volume slider to hear cues.");
        }
        return;
      }

      const nowMs = Date.now();
      const perCueCooldown = cue === "section" ? SECTION_COOLDOWN_MS : CUE_COOLDOWN_MS;
      const prevCueMs = lastCueTimeRef.current[cue] ?? 0;

      if (!explicitFeedback) {
        if (nowMs - prevCueMs < perCueCooldown) return;
        // Global overlap/dedup guard so specific handler cues suppress fallback click cues
        if (nowMs - lastGlobalCueTimeRef.current < GLOBAL_MIN_GAP_MS) return;
      }

      lastCueTimeRef.current[cue] = nowMs;
      lastGlobalCueTimeRef.current = nowMs;

      configureAudioSession();

      const ctx = ensureContext();
      if (ctx) {
        if (!unlockedRef.current) {
          unlockedRef.current = true;
          unlockWithSilentBuffer(ctx);
        }

        if (ctx.state === "running") {
          try {
            synthesizeCue(ctx, cue, clampedVol);
            if (explicitFeedback) {
              reportStatus("played", `Played ${cue} chime (${Math.round(clampedVol * 100)}%).`);
            }
            return;
          } catch {
            // Fall through to WAV fallback
          }
        } else {
          // Single resume attempt kicked off synchronously in the user gesture
          try {
            void ctx
              .resume()
              .then(() => {
                if (ctx.state === "running") {
                  synthesizeCue(ctx, cue, clampedVol);
                  if (explicitFeedback) {
                    reportStatus("played", `Played ${cue} chime (${Math.round(clampedVol * 100)}%).`);
                  }
                  return;
                }
                return tryWavFallback(cue, clampedVol).then((ok) => {
                  if (explicitFeedback) {
                    reportStatus(
                      ok ? "played" : "blocked",
                      ok
                        ? `Played ${cue} chime (${Math.round(clampedVol * 100)}%).`
                        : "Browser blocked audio playback. Check device mute or click Test sound again."
                    );
                  }
                });
              })
              .catch(() => {
                void tryWavFallback(cue, clampedVol).then((ok) => {
                  if (explicitFeedback) {
                    reportStatus(
                      ok ? "played" : "blocked",
                      ok
                        ? `Played ${cue} chime (${Math.round(clampedVol * 100)}%).`
                        : "Browser blocked audio playback. Check device mute or click Test sound again."
                    );
                  }
                });
              });
            return;
          } catch {
            // Fall through to WAV fallback
          }
        }
      }

      // No Web Audio or synchronous failure — play bundled local WAV asset
      void tryWavFallback(cue, clampedVol).then((ok) => {
        if (explicitFeedback) {
          reportStatus(
            ok ? "played" : "blocked",
            ok
              ? `Played ${cue} chime (${Math.round(clampedVol * 100)}%).`
              : "Audio unavailable on this device or blocked by browser settings."
          );
        }
      });
    },
    [ensureContext, reportStatus, tryWavFallback]
  );

  const setSoundEnabled = useCallback((next: boolean) => {
    soundEnabledRef.current = next;
    setSoundState(next);
    if (!next) stopActivePlayback();
    try {
      window.localStorage.setItem(SOUND_KEY, next ? "true" : "false");
    } catch {
      // Ignore storage errors
    }
  }, []);

  const setScrollSoundEnabled = useCallback((next: boolean) => {
    scrollSoundEnabledRef.current = next;
    setScrollSoundState(next);
    try {
      window.localStorage.setItem(SCROLL_SOUND_KEY, next ? "true" : "false");
    } catch {
      // Ignore storage errors
    }
  }, []);

  const setSoundVolume = useCallback((next: number) => {
    const clamped = Math.max(0, Math.min(1, Number.isFinite(next) ? next : DEFAULT_VOLUME));
    soundVolumeRef.current = clamped;
    setVolumeState(clamped);
    try {
      window.localStorage.setItem(VOLUME_KEY, clamped.toFixed(2));
      window.localStorage.setItem(VOLUME_VERSION_KEY, "1");
    } catch {
      // Ignore storage errors
    }
  }, []);

  const setScrollSoundVolume = useCallback((next: number) => {
    const clamped = Math.max(0, Math.min(1, Number.isFinite(next) ? next : DEFAULT_SCROLL_VOLUME));
    scrollSoundVolumeRef.current = clamped;
    setScrollVolumeState(clamped);
    try {
      window.localStorage.setItem(SCROLL_VOLUME_KEY, clamped.toFixed(2));
    } catch {
      // Ignore storage errors
    }
  }, []);

  const toggleSoundWithFeedback = useCallback((): boolean => {
    const next = !soundEnabledRef.current;
    setSoundEnabled(next);
    if (next) {
      const vol = soundVolumeRef.current > 0 ? soundVolumeRef.current : DEFAULT_VOLUME;
      if (soundVolumeRef.current <= 0) setSoundVolume(vol);
      fireCue("toggle", vol, true);
    } else {
      reportStatus("muted", "Interaction sound muted.");
    }
    return next;
  }, [fireCue, reportStatus, setSoundEnabled, setSoundVolume]);

  const toggleScrollSoundWithFeedback = useCallback((): boolean => {
    const next = !scrollSoundEnabledRef.current;
    setScrollSoundEnabled(next);
    if (next) {
      const vol = scrollSoundVolumeRef.current > 0 ? scrollSoundVolumeRef.current : DEFAULT_SCROLL_VOLUME;
      if (scrollSoundVolumeRef.current <= 0) setScrollSoundVolume(vol);
      fireCue("section", vol, true);
    } else {
      reportStatus("muted", "Scroll cues muted.");
    }
    return next;
  }, [fireCue, reportStatus, setScrollSoundEnabled, setScrollSoundVolume]);

  const setReducedMotion = useCallback((next: ReducedMotionPref) => {
    setMotionState(next);
    try {
      if (next === "system") {
        window.localStorage.removeItem(MOTION_KEY);
      } else {
        window.localStorage.setItem(MOTION_KEY, next);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const setTableDensity = useCallback((next: TableDensity) => {
    setDensityState(next);
    try {
      window.localStorage.setItem(DENSITY_KEY, next);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const playCue = useCallback(
    (cue: SoundCue, options?: { sensitive?: boolean }) => {
      if (options?.sensitive) return;
      if (cue === "section") {
        if (!scrollSoundEnabledRef.current || scrollSoundVolumeRef.current <= 0) return;
        fireCue("section", scrollSoundVolumeRef.current, false);
        return;
      }
      if (!soundEnabledRef.current || soundVolumeRef.current <= 0) return;
      fireCue(cue, soundVolumeRef.current, false);
    },
    [fireCue]
  );

  // Explicit user-initiated test buttons always unlock and play with honest live status
  const playTestCue = useCallback(() => {
    const vol = soundVolumeRef.current > 0 ? soundVolumeRef.current : DEFAULT_VOLUME;
    fireCue("confirm", vol, true);
  }, [fireCue]);

  const playScrollTestCue = useCallback(() => {
    const vol = scrollSoundVolumeRef.current > 0 ? scrollSoundVolumeRef.current : DEFAULT_SCROLL_VOLUME;
    fireCue("section", vol, true);
  }, [fireCue]);

  /**
   * Centralized, deduplicated global interaction sound bridge (bubble phase).
   * React handlers run FIRST inside #root; explicit cues ("confirm", "copy", "error", "notice")
   * win and suppress this gentle fallback "toggle" cue via GLOBAL_MIN_GAP_MS.
   */
  useEffect(() => {
    let preClickPathname = typeof window !== "undefined" ? window.location.pathname : "/";

    const onDocumentClickCapture = () => {
      preClickPathname = window.location.pathname;
    };

    const onDocumentClick = (event: MouseEvent) => {
      if (!soundEnabledRef.current || soundVolumeRef.current <= 0) return;
      const target = event.target as Element | null;
      if (!target) return;
      const interactive = target.closest(
        "button, a[href], summary, [role='button'], [role='menuitem'], [role='tab']"
      );
      if (!interactive) return;
      if (interactive.getAttribute("data-sound") === "off" || interactive.getAttribute("data-sound") === "custom") {
        return;
      }
      if (interactive instanceof HTMLButtonElement && interactive.disabled) return;
      if (interactive.getAttribute("aria-disabled") === "true") return;
      if (isSensitiveInteractionTarget(interactive)) return;

      // If this click already triggered an SPA route change (e.g., <Link> or button calling navigate()),
      // defer to RouteSoundObserver so navigation plays one single cue instead of two.
      if (window.location.pathname !== preClickPathname) {
        return;
      }

      // Let RouteSoundObserver play the single navigation cue for internal route transitions
      // (and stay completely silent when navigating to auth/MFA routes).
      if (interactive instanceof HTMLAnchorElement) {
        const rawHref = interactive.getAttribute("href") ?? "";
        const targetAttr = interactive.getAttribute("target");
        const isPlainNav =
          !interactive.hasAttribute("download") &&
          (!targetAttr || targetAttr === "_self") &&
          !event.metaKey &&
          !event.ctrlKey &&
          !event.shiftKey &&
          !event.altKey &&
          event.button === 0 &&
          rawHref !== "" &&
          !rawHref.startsWith("#") &&
          !rawHref.startsWith("mailto:") &&
          !rawHref.startsWith("tel:");
        if (isPlainNav) {
          try {
            const dest = new URL(interactive.href, window.location.href);
            if (dest.origin === window.location.origin) {
              if (isSensitivePathname(dest.pathname)) return;
              if (dest.pathname !== preClickPathname) return;
            }
          } catch {
            // Fall through to standard click cue for unparseable hrefs
          }
        }
      }

      // Subtle distinct cue: copy/confirm links get explicit cues inside handlers; general controls get gentle toggle
      const isSummary = interactive.tagName === "SUMMARY";
      fireCue(isSummary ? "notice" : "toggle", soundVolumeRef.current, false);
    };

    const onDocumentChange = (event: Event) => {
      if (!soundEnabledRef.current || soundVolumeRef.current <= 0) return;
      const target = event.target as Element | null;
      if (!target) return;
      if (target instanceof HTMLSelectElement) {
        if (target.getAttribute("data-sound") === "off") return;
        if (isSensitiveInteractionTarget(target)) return;
        fireCue("toggle", soundVolumeRef.current, false);
      }
    };

    document.addEventListener("click", onDocumentClickCapture, true);
    document.addEventListener("click", onDocumentClick);
    document.addEventListener("change", onDocumentChange);
    return () => {
      document.removeEventListener("click", onDocumentClickCapture, true);
      document.removeEventListener("click", onDocumentClick);
      document.removeEventListener("change", onDocumentChange);
    };
  }, [fireCue]);

  return (
    <PreferencesContext.Provider
      value={{
        soundEnabled,
        setSoundEnabled,
        toggleSoundWithFeedback,
        scrollSoundEnabled,
        setScrollSoundEnabled,
        toggleScrollSoundWithFeedback,
        soundVolume,
        setSoundVolume,
        scrollSoundVolume,
        setScrollSoundVolume,
        reducedMotion,
        setReducedMotion,
        tableDensity,
        setTableDensity,
        playCue,
        playTestCue,
        playScrollTestCue,
        lastSoundStatus,
        lastSoundMessage
      }}
    >
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences(): PreferencesContextValue {
  const ctx = useContext(PreferencesContext);
  if (!ctx) throw new Error("usePreferences must be used inside PreferencesProvider");
  return ctx;
}
