"use client";

import { initAudio } from "@/lib/audio/AudioEngine";
import { site } from "@/lib/content";
import { startTour, stopTour } from "@/lib/motion/tour";
import { warpTo } from "@/lib/motion/warp";
import { usePortfolio } from "@/lib/state/store";

/** Top navigation — every button routes through the ONE warpTo() path. */
export default function NavHub() {
  const active = usePortfolio((s) => s.activeSection);
  const isMuted = usePortfolio((s) => s.isMuted);
  const tourActive = usePortfolio((s) => s.tourActive);
  const setTerminalOpen = usePortfolio((s) => s.setTerminalOpen);
  const setCvOpen = usePortfolio((s) => s.setCvOpen);

  return (
    <header className="absolute top-0 inset-x-0 flex items-center gap-3 px-4 md:px-6 py-3.5">
      <div
        className="font-mono text-sm tracking-widest text-ink select-none"
        aria-hidden="true"
      >
        <span className="sys-dot" />
        <span className="text-accent">SRV</span>
        <span className="text-ink-dim">://</span>
      </div>

      <nav
        aria-label="Worlds"
        data-scroll
        className="glass flex items-center gap-0.5 px-1.5 py-1 mx-auto max-w-full overflow-x-auto"
      >
        {site.sections.map((s, i) => (
          <button
            key={s.id}
            type="button"
            className="nav-btn shrink-0"
            aria-current={active === s.id}
            onClick={() => warpTo(s.id)}
          >
            <span className="opacity-50 mr-1.5">{i + 1}</span>
            {s.label}
          </button>
        ))}
      </nav>

      <div className="flex items-center gap-2">
        <button
          type="button"
          className="nav-btn hidden md:block"
          aria-pressed={tourActive}
          aria-label={tourActive ? "Stop the tour" : "Start the cinematic tour"}
          title="Autopilot — fly every world"
          onClick={() => {
            initAudio();
            if (usePortfolio.getState().tourActive) stopTour();
            else startTour();
          }}
        >
          {tourActive ? "■ STOP" : "▶ TOUR"}
        </button>
        <button
          type="button"
          className="nav-btn hidden md:block"
          aria-label="Open recruiter mode — printable CV"
          title="In a hurry? Clean one-page CV"
          onClick={() => setCvOpen(true)}
        >
          CV
        </button>
        <button
          type="button"
          className="icon-btn"
          aria-label={isMuted ? "Unmute sound" : "Mute sound"}
          aria-pressed={!isMuted}
          title={site.hud.muteLabel}
          onClick={() => {
            const engine = initAudio();
            engine.setMuted(!usePortfolio.getState().isMuted);
          }}
        >
          {isMuted ? (
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path d="M2 6h3l4-3v10l-4-3H2V6z" fill="currentColor" />
              <path d="M11 6l4 4m0-4l-4 4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
            </svg>
          ) : (
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path d="M2 6h3l4-3v10l-4-3H2V6z" fill="currentColor" />
              <path d="M11.5 5.5a4 4 0 010 5M13 3.5a6.5 6.5 0 010 9" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
            </svg>
          )}
        </button>
        <button
          type="button"
          className="icon-btn hidden md:grid"
          aria-label="Open developer terminal"
          title={site.hud.terminalHint}
          onClick={() => setTerminalOpen(true)}
        >
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path d="M3 5l3 3-3 3M8 11h5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>
    </header>
  );
}
