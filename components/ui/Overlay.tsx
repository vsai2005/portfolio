"use client";

import { useEffect, useRef, useState } from "react";
import { sectionById, sectionIds, site } from "@/lib/content";
import { registerScrollReset, warpTo } from "@/lib/motion/warp";
import { usePortfolio } from "@/lib/state/store";
import Hud from "./Hud";
import NavHub from "./NavHub";
import SectionCards from "./cards/SectionCards";

/**
 * Boot / calibration splash — covers the very first paint while the
 * canvas warms up, fades itself out via CSS, and never captures input
 * (pointer-events: none). Shown once per browser session.
 */
function BootSequence() {
  const [gone, setGone] = useState(false);
  useEffect(() => {
    if (window.sessionStorage.getItem("srv-boot")) {
      setGone(true);
      return;
    }
    window.sessionStorage.setItem("srv-boot", "1");
    const t = window.setTimeout(() => setGone(true), 2100);
    return () => window.clearTimeout(t);
  }, []);
  if (gone) return null;
  return (
    <div className="boot-layer" aria-hidden="true">
      <div>
        <div className="boot-logo">
          SRV<span>://</span>
        </div>
        <div className="boot-bar">
          <i />
        </div>
        <div className="boot-status">calibrating starfield…</div>
      </div>
    </div>
  );
}

/** Top-edge energy bar mirroring scroll (= descent) progress. */
function ScrollProgress() {
  const fillRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const update = () => {
      const max = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight,
      );
      if (fillRef.current)
        fillRef.current.style.transform = `scaleX(${Math.min(
          1,
          window.scrollY / max,
        ).toFixed(4)})`;
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);
  return (
    <div className="scroll-progress" aria-hidden="true">
      <div ref={fillRef} className="scroll-progress-fill" />
    </div>
  );
}

/** Giant outlined section index floating in the scene (depth cue). */
function SectionWatermark({ active }: { active: string }) {
  const idx = sectionIds.indexOf(active);
  const section = sectionById.get(active);
  if (idx < 0 || !section) return null;
  return (
    <div key={active} className="section-watermark" aria-hidden="true">
      <span className="section-watermark-num">
        {String(idx + 1).padStart(2, "0")}
      </span>
      <span className="section-watermark-label">{section.label}</span>
    </div>
  );
}

/**
 * Animated scroll/swipe hint — fades out after ~7s.
 * Shows "scroll to descend" on desktop, "swipe up to explore" on mobile.
 */
function ZoomHint() {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const t = window.setTimeout(() => setVisible(false), 7500);
    return () => window.clearTimeout(t);
  }, []);
  if (!visible) return null;
  return (
    <div className="zoom-hint left-1/2 -translate-x-1/2 md:left-8 md:translate-x-0 bottom-[54%] md:bottom-8 flex flex-col items-center gap-1.5">
      <span className="font-mono text-[11px] text-ink-dim tracking-wider uppercase text-center">
        <span className="hidden md:inline">
          scroll to descend · swipe ⇄ or drag space to look
        </span>
        <span className="md:hidden">swipe to explore · two fingers to look</span>
      </span>
      <svg
        className="zoom-hint-arrow text-accent"
        width="20"
        height="20"
        viewBox="0 0 20 20"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M10 4v12M5 11l5 5 5-5"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity="0.7"
        />
      </svg>
    </div>
  );
}

/**
 * Mobile bottom navigation — prev/next section with the current
 * section name. Uses the same warpTo() path as the top nav.
 */
function MobileNav() {
  const active = usePortfolio((s) => s.activeSection);
  const isWarping = usePortfolio((s) => s.isWarping);
  const idx = sectionIds.indexOf(active);
  const section = sectionById.get(active);
  const hasPrev = idx > 0;
  const hasNext = idx < sectionIds.length - 1;

  return (
    <div className="mobile-nav" aria-label="Section navigation">
      <button
        type="button"
        className="mobile-nav-btn"
        disabled={!hasPrev || isWarping}
        aria-label="Previous section"
        onClick={() => hasPrev && warpTo(sectionIds[idx - 1])}
      >
        <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
          <path
            d="M11 4L6 9l5 5"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
      <div className="flex flex-col items-center">
        <span className="mobile-nav-label">
          {idx + 1} / {sectionIds.length}
        </span>
        <span className="mobile-nav-section">{section?.label ?? "—"}</span>
      </div>
      <button
        type="button"
        className="mobile-nav-btn"
        disabled={!hasNext || isWarping}
        aria-label="Next section"
        onClick={() => hasNext && warpTo(sectionIds[idx + 1])}
      >
        <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
          <path
            d="M7 4l5 5-5 5"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
    </div>
  );
}

/**
 * Layer C — HTML/CSS above the canvas. The chrome (nav, HUD, hints,
 * mobile dock) stays fixed; the glass cards live in normal document
 * flow, so the browser's real scrollbar scrolls them and the scroll
 * position drives the camera descent (see useZoomControl). During a
 * warp the whole card stack implodes via the `.imploding` choreography
 * and the incoming section remounts with the entry stagger (key={active}).
 */
export default function Overlay() {
  const active = usePortfolio((s) => s.activeSection);
  const isWarping = usePortfolio((s) => s.isWarping);
  const tourActive = usePortfolio((s) => s.tourActive);
  const photoMode = usePortfolio((s) => s.photoMode);
  const cinema = isWarping || tourActive || photoMode;
  const section = sectionById.get(active);

  useEffect(() => {
    registerScrollReset(() => {
      window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
    });
    return () => registerScrollReset(null);
  }, []);

  if (!section) return null;

  return (
    <div className={cinema ? "cinema-on" : undefined}>
      <div className="letterbox-top" aria-hidden="true" />
      <div className="letterbox-bottom" aria-hidden="true" />
      {photoMode && (
        <p className="photo-hint">click to capture · esc to exit</p>
      )}
      <div className="aurora" aria-hidden="true" />
      <SectionWatermark active={active} />
      <div className="fx-layer" aria-hidden="true" />
      <div className="viewport-frame" aria-hidden="true" />
      <ScrollProgress />
      <BootSequence />
      <div className="ui-layer">
        <NavHub />
        <Hud />
        <ZoomHint />
        <MobileNav />
      </div>
      <main
        id="content"
        className={`content-flow ${isWarping ? "imploding" : ""}`}
      >
        <div
          key={active}
          aria-live="polite"
          className="cards card-column space-y-4"
        >
          <SectionCards section={section} />
        </div>
      </main>
    </div>
  );
}
