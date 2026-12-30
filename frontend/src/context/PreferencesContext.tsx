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
  soundVolume: number;
  setSoundVolume: (next: number) => void;
  reducedMotion: ReducedMotionPref;
  setReducedMotion: (next: ReducedMotionPref) => void;
  tableDensity: TableDensity;
  setTableDensity: (next: TableDensity) => void;
  playCue: (cue: SoundCue, options?: { sensitive?: boolean }) => void;
  playTestCue: () => void;
  lastSoundStatus: SoundPlaybackStatus;
  lastSoundMessage: string;
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

const SOUND_KEY = "scholia-sound-enabled";
const SCROLL_SOUND_KEY = "scholia-scroll-sound-enabled";
const VOLUME_KEY = "scholia-sound-volume";
const VOLUME_VERSION_KEY = "scholia-sound-volume-v2";
const MOTION_KEY = "scholia-reduced-motion";
const DENSITY_KEY = "scholia-table-density";
const DEFAULT_VOLUME = 0.65;
const CUE_COOLDOWN_MS = 120;

const CUE_ASSETS: Record<SoundCue, string> = {
  confirm: "/sounds/confirm.wav",
  copy: "/sounds/copy.wav",
  toggle: "/sounds/toggle.wav",
  notice: "/sounds/notice.wav",
  error: "/sounds/error.wav",
  section: "/sounds/section.wav"
};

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
    if (raw === null) return DEFAULT_VOLUME;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed < 0 || parsed > 1) return DEFAULT_VOLUME;
    // One-time migration: earlier release stored 0.00 for new visitors due to Number(null) === 0
    if (parsed === 0 && window.localStorage.getItem(VOLUME_VERSION_KEY) !== "1") {
      window.localStorage.setItem(VOLUME_KEY, DEFAULT_VOLUME.toFixed(2));
      window.localStorage.setItem(VOLUME_VERSION_KEY, "1");
      return DEFAULT_VOLUME;
    }
    return parsed;
  } catch {
    return DEFAULT_VOLUME;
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
 * audio session so the hardware Ring/Silent switch does not silently suppress Test sound.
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
    src.onended = () => {
      try {
        src.disconnect();
      } catch {
        // Ignore disconnect error
      }
    };
  } catch {
    // Ignore on partial mock AudioContext implementations
  }
}

/**
 * Original procedural Web Audio cue synthesizer matched in loudness to the bundled
 * /sounds/*.wav assets. Disconnects all nodes on completion to prevent graph buildup.
 */
function synthesizeCue(ctx: AudioContext, cue: SoundCue, volume: number): boolean {
  const peak = Math.max(0.06, Math.min(1, volume) * 0.34);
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
    primary.frequency.setValueAtTime(293.66, now); // D4 gentle wooden page-turn resonance
    overtone.frequency.setValueAtTime(587.33, now);
    overtoneGain.gain.setValueAtTime(0.12, now);
    master.gain.exponentialRampToValueAtTime(0.0005, now + 0.16);
    stopAfter = 0.18;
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

  primary.onended = () => {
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

async function playCachedWav(cue: SoundCue, volume: number): Promise<boolean> {
  try {
    if (typeof Audio === "undefined") return false;
    let el = wavCache[cue];
    if (!el) {
      el = new Audio(CUE_ASSETS[cue]);
      el.preload = "auto";
      el.setAttribute("playsinline", "true");
      wavCache[cue] = el;
    }
    el.currentTime = 0;
    el.volume = Math.max(0.05, Math.min(1, volume));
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
  const [soundEnabled, setSoundState] = useState<boolean>(() => readInitialSound());
  const [scrollSoundEnabled, setScrollSoundState] = useState<boolean>(() => {
    try { return window.localStorage.getItem(SCROLL_SOUND_KEY) === "true"; } catch { return false; }
  });
  const [soundVolume, setVolumeState] = useState<number>(() => readInitialVolume());
  const [reducedMotion, setMotionState] = useState<ReducedMotionPref>(() => readInitialMotion());
  const [tableDensity, setDensityState] = useState<TableDensity>(() => readInitialDensity());
  const [lastSoundStatus, setLastSoundStatus] = useState<SoundPlaybackStatus>("idle");
  const [lastSoundMessage, setLastSoundMessage] = useState<string>("");

  const soundEnabledRef = useRef<boolean>(soundEnabled);
  const scrollSoundEnabledRef = useRef<boolean>(scrollSoundEnabled);
  const soundVolumeRef = useRef<number>(soundVolume);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const unlockedRef = useRef<boolean>(false);
  const lastCueTimeRef = useRef<Partial<Record<SoundCue, number>>>({});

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
    applyDocumentPreferences(reducedMotion, tableDensity);
  }, [reducedMotion, tableDensity]);

  useEffect(() => {
    return () => {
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
        if (explicitFeedback) reportStatus("muted", "Volume is set to 0%. Raise the volume slider to hear cues.");
        return;
      }

      const nowMs = Date.now();
      const prevMs = lastCueTimeRef.current[cue] ?? 0;
      if (!explicitFeedback && nowMs - prevMs < CUE_COOLDOWN_MS) return;
      lastCueTimeRef.current[cue] = nowMs;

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
            if (explicitFeedback) reportStatus("played", `Played ${cue} chime (${Math.round(clampedVol * 100)}%).`);
            return;
          } catch {
            // Fall through to WAV element fallback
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
            // Fall through to WAV element fallback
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
    try {
      window.localStorage.setItem(SOUND_KEY, next ? "true" : "false");
    } catch {
      // Ignore storage errors
    }
  }, []);

  /**
   * Synchronous opt-in toggle + immediate confirmation chime inside the SAME user click stack.
   */
  const toggleSoundWithFeedback = useCallback((): boolean => {
    const next = !soundEnabledRef.current;
    setSoundEnabled(next);
    if (next) {
      const vol = soundVolumeRef.current > 0 ? soundVolumeRef.current : DEFAULT_VOLUME;
      if (soundVolumeRef.current <= 0) {
        soundVolumeRef.current = vol;
        setVolumeState(vol);
        try {
          window.localStorage.setItem(VOLUME_KEY, vol.toFixed(2));
          window.localStorage.setItem(VOLUME_VERSION_KEY, "1");
        } catch {
          // Ignore storage errors
        }
      }
      fireCue("toggle", vol, true);
    } else {
      reportStatus("muted", "Interface sound turned off.");
    }
    return next;
  }, [fireCue, reportStatus, setSoundEnabled]);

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
      if (cue === "section" && !scrollSoundEnabledRef.current) return;
      fireCue(cue, soundVolumeRef.current, false);
    },
    [fireCue]
  );

  // Explicit user-initiated Test Sound button always unlocks and plays a clear sample with honest status feedback
  const playTestCue = useCallback(() => {
    const vol = soundVolumeRef.current > 0 ? soundVolumeRef.current : DEFAULT_VOLUME;
    fireCue("confirm", vol, true);
  }, [fireCue]);

  return (
    <PreferencesContext.Provider
      value={{
        soundEnabled,
        setSoundEnabled,
        toggleSoundWithFeedback,
        scrollSoundEnabled,
        setScrollSoundEnabled,
        soundVolume,
        setSoundVolume,
        reducedMotion,
        setReducedMotion,
        tableDensity,
        setTableDensity,
        playCue,
        playTestCue,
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
