import { useEffect, useRef, useState } from "react";
import { Volume2, VolumeX, X } from "lucide-react";
import { usePreferences } from "../../context/PreferencesContext";
import { cn } from "../../lib/utils";

/**
 * Compact, discoverable sound preferences popover shared across the public navbar,
 * interactive demo header, and authenticated workspace header.
 * Keeps interaction sounds and section scroll cues independently configurable.
 */
export function SoundControlsPopover({ className }: { className?: string }) {
  const {
    soundEnabled,
    toggleSoundWithFeedback,
    scrollSoundEnabled,
    toggleScrollSoundWithFeedback,
    soundVolume,
    setSoundVolume,
    scrollSoundVolume,
    setScrollSoundVolume,
    playTestCue,
    playScrollTestCue,
    lastSoundStatus,
    lastSoundMessage
  } = usePreferences();

  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    const onClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onClickOutside);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onClickOutside);
    };
  }, [open]);

  const anyEnabled = soundEnabled || scrollSoundEnabled;

  return (
    <div ref={containerRef} className={cn("relative", className)}>
      <button
        ref={triggerRef}
        type="button"
        data-sound="custom"
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={anyEnabled ? "Sound settings (enabled)" : "Sound settings (muted)"}
        title="Sound settings"
        onClick={() => setOpen((prev) => !prev)}
        className={cn(
          "min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-[var(--radius-md)] border cursor-pointer",
          "transition-[background-color,color,border-color,transform] duration-[var(--duration-fast)] ease-[var(--ease-out)] active:scale-[0.96]",
          anyEnabled
            ? "border-accent/50 bg-accent-soft/75 text-accent-text hover:bg-accent-soft"
            : "border-border bg-surface text-text-muted hover:text-text hover:bg-surface-alt"
        )}
      >
        {anyEnabled ? (
          <Volume2 className="w-[18px] h-[18px]" aria-hidden="true" />
        ) : (
          <VolumeX className="w-[18px] h-[18px]" aria-hidden="true" />
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Audio feedback preferences"
          className="popover-enter origin-top-right absolute right-0 mt-2 w-[min(300px,calc(100vw-1.5rem))] rounded-[var(--radius-lg)] border border-border bg-surface shadow-[var(--shadow-lg)] z-50 p-4 space-y-4 text-text"
        >
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-border-subtle">
            <div>
              <h2 className="text-[0.9rem] font-semibold text-text m-0">Interface sound</h2>
              <p className="text-[0.74rem] text-text-subtle m-0">
                Off by default · Silent on sign-in &amp; MFA
              </p>
            </div>
            <button
              type="button"
              data-sound="off"
              aria-label="Close sound settings"
              onClick={() => setOpen(false)}
              className="min-w-[30px] min-h-[30px] inline-flex items-center justify-center rounded-[var(--radius-sm)] text-text-muted hover:bg-surface-alt cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {/* Interaction cues */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <label className="flex items-center gap-2 text-[0.84rem] font-medium text-text cursor-pointer">
                <input
                  type="checkbox"
                  data-sound="custom"
                  checked={soundEnabled}
                  onChange={() => toggleSoundWithFeedback()}
                  className="accent-[var(--accent)]"
                />
                Interaction cues
              </label>
              <button
                type="button"
                data-sound="custom"
                onClick={playTestCue}
                className="text-[0.76rem] font-medium text-accent-text underline underline-offset-2 bg-transparent border-0 p-0 cursor-pointer"
              >
                Test sound
              </button>
            </div>
            <div>
              <label
                htmlFor="popover-sound-vol"
                className="flex justify-between text-[0.74rem] text-text-subtle mb-1 tabular-nums"
              >
                <span>Interaction volume</span>
                <span>{Math.round(soundVolume * 100)}%</span>
              </label>
              <input
                id="popover-sound-vol"
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={soundVolume}
                onChange={(e) => setSoundVolume(Number(e.target.value))}
                className="w-full accent-[var(--accent)]"
              />
            </div>
          </div>

          {/* Scroll section cues (independent opt-in & volume) */}
          <div className="pt-3 border-t border-border-subtle space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <label className="flex items-center gap-2 text-[0.84rem] font-medium text-text cursor-pointer">
                <input
                  type="checkbox"
                  data-sound="custom"
                  checked={scrollSoundEnabled}
                  onChange={() => toggleScrollSoundWithFeedback()}
                  className="accent-[var(--accent)]"
                />
                Scroll section cues
              </label>
              <button
                type="button"
                data-sound="custom"
                onClick={playScrollTestCue}
                className="text-[0.76rem] font-medium text-accent-text underline underline-offset-2 bg-transparent border-0 p-0 cursor-pointer"
              >
                Test cue
              </button>
            </div>
            <div>
              <label
                htmlFor="popover-scroll-vol"
                className="flex justify-between text-[0.74rem] text-text-subtle mb-1 tabular-nums"
              >
                <span>Scroll cue volume</span>
                <span>{Math.round(scrollSoundVolume * 100)}%</span>
              </label>
              <input
                id="popover-scroll-vol"
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={scrollSoundVolume}
                onChange={(e) => setScrollSoundVolume(Number(e.target.value))}
                className="w-full accent-[var(--accent)]"
              />
            </div>
          </div>

          <p
            role="status"
            aria-live="polite"
            className={`text-[0.74rem] min-h-[1rem] m-0 ${
              lastSoundStatus === "blocked" ? "text-warning" : "text-text-subtle"
            }`}
          >
            {lastSoundMessage || "Toggle cues on to hear tactile feedback."}
          </p>
        </div>
      )}
    </div>
  );
}
