import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";

export type SoundCue = "confirm" | "copy" | "toggle" | "notice" | "error";
export type ReducedMotionPref = "system" | "reduce" | "no-preference";
export type TableDensity = "comfortable" | "compact";

interface PreferencesContextValue {
  soundEnabled: boolean;
  setSoundEnabled: (next: boolean) => void;
  soundVolume: number;
  setSoundVolume: (next: number) => void;
  reducedMotion: ReducedMotionPref;
  setReducedMotion: (next: ReducedMotionPref) => void;
  tableDensity: TableDensity;
  setTableDensity: (next: TableDensity) => void;
  playCue: (cue: SoundCue, options?: { sensitive?: boolean }) => void;
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

const SOUND_KEY = "scholia-sound-enabled";
const VOLUME_KEY = "scholia-sound-volume";
const MOTION_KEY = "scholia-reduced-motion";
const DENSITY_KEY = "scholia-table-density";

function readInitialSound(): boolean {
  try {
    return window.localStorage.getItem(SOUND_KEY) === "true";
  } catch {
    return false;
  }
}

function readInitialVolume(): number {
  try {
    const raw = Number(window.localStorage.getItem(VOLUME_KEY));
    if (Number.isFinite(raw) && raw >= 0 && raw <= 1) return raw;
    return 0.35;
  } catch {
    return 0.35;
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
 * Centralized, strictly opt-in Web Audio interaction synthesizer.
 * - OFF by default, zero autoplay, zero external audio downloads or copyrighted sounds.
 * - Low default volume (0.35), adjustable, immediate mute.
 * - Never used as the sole indicator of state; suppressed in sensitive auth/security flows.
 */
function synthesizeCue(ctx: AudioContext, cue: SoundCue, volume: number): void {
  const scaled = Math.max(0.001, Math.min(1, volume) * 0.08);
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sine";

  if (cue === "confirm") {
    osc.frequency.setValueAtTime(523.25, now);
    osc.frequency.exponentialRampToValueAtTime(659.25, now + 0.08);
    gain.gain.setValueAtTime(scaled, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.14);
  } else if (cue === "copy") {
    osc.frequency.setValueAtTime(698.46, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.055);
    gain.gain.setValueAtTime(scaled * 0.85, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.095);
  } else if (cue === "toggle") {
    osc.frequency.setValueAtTime(415, now);
    osc.frequency.exponentialRampToValueAtTime(493.88, now + 0.045);
    gain.gain.setValueAtTime(scaled * 0.7, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.075);
  } else if (cue === "notice") {
    osc.frequency.setValueAtTime(440, now);
    gain.gain.setValueAtTime(scaled * 0.75, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.12);
  } else {
    osc.frequency.setValueAtTime(233.08, now);
    osc.frequency.exponentialRampToValueAtTime(196, now + 0.11);
    gain.gain.setValueAtTime(scaled * 0.9, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.16);
  }

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.18);
}

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [soundEnabled, setSoundState] = useState<boolean>(() => readInitialSound());
  const [soundVolume, setVolumeState] = useState<number>(() => readInitialVolume());
  const [reducedMotion, setMotionState] = useState<ReducedMotionPref>(() => readInitialMotion());
  const [tableDensity, setDensityState] = useState<TableDensity>(() => readInitialDensity());
  const audioCtxRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    applyDocumentPreferences(reducedMotion, tableDensity);
  }, [reducedMotion, tableDensity]);

  useEffect(() => {
    return () => {
      if (audioCtxRef.current) {
        void audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
    };
  }, []);

  const setSoundEnabled = useCallback((next: boolean) => {
    setSoundState(next);
    try {
      window.localStorage.setItem(SOUND_KEY, next ? "true" : "false");
    } catch {
      // Ignore storage errors
    }
  }, []);

  const setSoundVolume = useCallback((next: number) => {
    const clamped = Math.max(0, Math.min(1, Number.isFinite(next) ? next : 0.35));
    setVolumeState(clamped);
    try {
      window.localStorage.setItem(VOLUME_KEY, clamped.toFixed(2));
    } catch {
      // Ignore storage errors
    }
  }, []);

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
      if (!soundEnabled || soundVolume <= 0 || options?.sensitive) return;
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        if (!audioCtxRef.current || audioCtxRef.current.state === "closed") {
          audioCtxRef.current = new AudioCtx();
        }
        const ctx = audioCtxRef.current;
        if (ctx.state === "suspended") {
          void ctx.resume().then(() => synthesizeCue(ctx, cue, soundVolume)).catch(() => {});
          return;
        }
        synthesizeCue(ctx, cue, soundVolume);
      } catch {
        // Ignore restricted AudioContext or autoplay errors silently
      }
    },
    [soundEnabled, soundVolume]
  );

  return (
    <PreferencesContext.Provider
      value={{
        soundEnabled,
        setSoundEnabled,
        soundVolume,
        setSoundVolume,
        reducedMotion,
        setReducedMotion,
        tableDensity,
        setTableDensity,
        playCue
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
