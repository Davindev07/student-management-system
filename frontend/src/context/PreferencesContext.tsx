import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";

export type SoundCue = "confirm" | "copy" | "toggle" | "notice" | "error";
export type ReducedMotionPref = "system" | "reduce" | "no-preference";
export type TableDensity = "comfortable" | "compact";

interface PreferencesContextValue {
  soundEnabled: boolean;
  setSoundEnabled: (next: boolean) => void;
  toggleSoundWithFeedback: () => boolean;
  soundVolume: number;
  setSoundVolume: (next: number) => void;
  reducedMotion: ReducedMotionPref;
  setReducedMotion: (next: ReducedMotionPref) => void;
  tableDensity: TableDensity;
  setTableDensity: (next: TableDensity) => void;
  playCue: (cue: SoundCue, options?: { sensitive?: boolean }) => void;
  playTestCue: () => void;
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
    const raw = window.localStorage.getItem(VOLUME_KEY);
    if (raw === null) return 0.55;
    const parsed = Number(raw);
    if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 1) return parsed;
    return 0.55;
  } catch {
    return 0.55;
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
 * Original, subtle procedural Web Audio cue synthesizer.
 * Uses a soft dual-harmonic envelope (fundamental + gentle overtone) calibrated
 * to remain clearly audible on small laptop/phone speakers without harshness.
 * Zero external audio assets, zero copyrighted or branded sounds.
 */
function synthesizeCue(ctx: AudioContext, cue: SoundCue, volume: number): void {
  const peak = Math.max(0.015, Math.min(1, volume) * 0.18);
  const now = ctx.currentTime;

  const master = ctx.createGain();
  master.gain.setValueAtTime(0.0001, now);
  master.gain.linearRampToValueAtTime(peak, now + 0.012);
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
    master.gain.exponentialRampToValueAtTime(0.0005, now + 0.2);
    stopAfter = 0.22;
  } else if (cue === "copy") {
    primary.frequency.setValueAtTime(659.25, now);
    primary.frequency.exponentialRampToValueAtTime(880, now + 0.06);
    overtone.frequency.setValueAtTime(1318.5, now);
    overtone.frequency.exponentialRampToValueAtTime(1760, now + 0.06);
    master.gain.exponentialRampToValueAtTime(0.0005, now + 0.15);
    stopAfter = 0.17;
  } else if (cue === "toggle") {
    primary.frequency.setValueAtTime(440, now);
    primary.frequency.exponentialRampToValueAtTime(554.37, now + 0.055);
    overtone.frequency.setValueAtTime(880, now);
    master.gain.exponentialRampToValueAtTime(0.0005, now + 0.13);
    stopAfter = 0.15;
  } else if (cue === "notice") {
    primary.frequency.setValueAtTime(493.88, now);
    overtone.frequency.setValueAtTime(987.77, now);
    master.gain.exponentialRampToValueAtTime(0.0005, now + 0.18);
    stopAfter = 0.2;
  } else {
    primary.frequency.setValueAtTime(246.94, now);
    primary.frequency.exponentialRampToValueAtTime(196, now + 0.12);
    overtone.frequency.setValueAtTime(369.99, now);
    overtoneGain.gain.setValueAtTime(0.18, now);
    master.gain.exponentialRampToValueAtTime(0.0005, now + 0.2);
    stopAfter = 0.22;
  }

  primary.connect(master);
  overtone.connect(overtoneGain);
  overtoneGain.connect(master);

  primary.start(now);
  overtone.start(now);
  primary.stop(now + stopAfter);
  overtone.stop(now + stopAfter);
}

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [soundEnabled, setSoundState] = useState<boolean>(() => readInitialSound());
  const [soundVolume, setVolumeState] = useState<number>(() => readInitialVolume());
  const [reducedMotion, setMotionState] = useState<ReducedMotionPref>(() => readInitialMotion());
  const [tableDensity, setDensityState] = useState<TableDensity>(() => readInitialDensity());

  // Refs avoid stale closures when sound toggles or cues fire inside the same click gesture
  const soundEnabledRef = useRef<boolean>(soundEnabled);
  const soundVolumeRef = useRef<number>(soundVolume);
  const audioCtxRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    soundVolumeRef.current = soundVolume;
  }, [soundVolume]);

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

  const ensureUnlockedContext = useCallback((): AudioContext | null => {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      if (!audioCtxRef.current || audioCtxRef.current.state === "closed") {
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      // Trigger resume synchronously inside the user-gesture stack (required on iOS Safari & mobile Chrome)
      if (ctx.state === "suspended") {
        void ctx.resume().catch(() => {});
      }
      return ctx;
    } catch {
      return null;
    }
  }, []);

  const fireCue = useCallback(
    (cue: SoundCue, volume: number) => {
      const ctx = ensureUnlockedContext();
      if (!ctx) return;
      try {
        if (ctx.state === "suspended") {
          // Wait briefly for the resume promise kicked off synchronously in this gesture
          void ctx.resume().then(() => synthesizeCue(ctx, cue, volume)).catch(() => {});
          return;
        }
        synthesizeCue(ctx, cue, volume);
      } catch {
        // Ignore restricted AudioContext or device-mute limitations silently
      }
    },
    [ensureUnlockedContext]
  );

  const setSoundEnabled = useCallback((next: boolean) => {
    soundEnabledRef.current = next;
    setSoundState(next);
    try {
      window.localStorage.setItem(SOUND_KEY, next ? "true" : "false");
    } catch {
      // Ignore storage errors
    }
  }, []);

  /**
   * Synchronous opt-in toggle + immediate confirmation chime inside the SAME user click stack.
   * Fixes the stale-closure + setTimeout gesture-loss bug on desktop & mobile browsers.
   */
  const toggleSoundWithFeedback = useCallback((): boolean => {
    const next = !soundEnabledRef.current;
    setSoundEnabled(next);
    if (next && soundVolumeRef.current > 0) {
      fireCue("toggle", soundVolumeRef.current);
    }
    return next;
  }, [fireCue, setSoundEnabled]);

  const setSoundVolume = useCallback((next: number) => {
    const clamped = Math.max(0, Math.min(1, Number.isFinite(next) ? next : 0.55));
    soundVolumeRef.current = clamped;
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
      if (!soundEnabledRef.current || soundVolumeRef.current <= 0 || options?.sensitive) return;
      fireCue(cue, soundVolumeRef.current);
    },
    [fireCue]
  );

  // Explicit user-initiated Test Sound button always unlocks and plays a short sample immediately
  const playTestCue = useCallback(() => {
    const vol = soundVolumeRef.current > 0 ? soundVolumeRef.current : 0.55;
    fireCue("confirm", vol);
  }, [fireCue]);

  return (
    <PreferencesContext.Provider
      value={{
        soundEnabled,
        setSoundEnabled,
        toggleSoundWithFeedback,
        soundVolume,
        setSoundVolume,
        reducedMotion,
        setReducedMotion,
        tableDensity,
        setTableDensity,
        playCue,
        playTestCue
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
