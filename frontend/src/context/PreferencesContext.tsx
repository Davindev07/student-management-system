import { createContext, useCallback, useContext, useState, type ReactNode } from "react";

type SoundCue = "confirm" | "notice" | "error";

interface PreferencesContextValue {
  soundEnabled: boolean;
  setSoundEnabled: (next: boolean) => void;
  playCue: (cue: SoundCue) => void;
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null);
const SOUND_KEY = "scholia-sound-enabled";

function readInitialSound(): boolean {
  try {
    return window.localStorage.getItem(SOUND_KEY) === "true";
  } catch {
    return false;
  }
}

/**
 * Optional, OFF-by-default interface audio cues synthesized with Web Audio API.
 * Zero external audio assets, zero music/proprietary sounds, strictly opt-in
 * after explicit user interaction. Visual & aria-live feedback remain primary.
 */
function playWebAudioCue(cue: SoundCue): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    const now = ctx.currentTime;
    if (cue === "confirm") {
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(660, now + 0.09);
      gain.gain.setValueAtTime(0.04, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    } else if (cue === "notice") {
      osc.frequency.setValueAtTime(440, now);
      gain.gain.setValueAtTime(0.03, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    } else {
      osc.frequency.setValueAtTime(240, now);
      gain.gain.setValueAtTime(0.04, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    }
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.18);
    window.setTimeout(() => void ctx.close(), 300);
  } catch {
    // Ignore autoplay or restricted AudioContext errors silently
  }
}

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [soundEnabled, setSoundState] = useState<boolean>(() => readInitialSound());

  const setSoundEnabled = useCallback((next: boolean) => {
    setSoundState(next);
    try {
      window.localStorage.setItem(SOUND_KEY, next ? "true" : "false");
    } catch {
      // Ignore storage errors
    }
  }, []);

  const playCue = useCallback(
    (cue: SoundCue) => {
      if (!soundEnabled) return;
      playWebAudioCue(cue);
    },
    [soundEnabled]
  );

  return (
    <PreferencesContext.Provider value={{ soundEnabled, setSoundEnabled, playCue }}>
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences(): PreferencesContextValue {
  const ctx = useContext(PreferencesContext);
  if (!ctx) throw new Error("usePreferences must be used inside PreferencesProvider");
  return ctx;
}
