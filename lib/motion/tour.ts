"use client";

import gsap from "gsap";
import { sectionIds } from "@/lib/content";
import { usePortfolio } from "@/lib/state/store";
import { warpTo } from "./warp";

/**
 * Autopilot — the director's cut. One press flies the whole portfolio:
 * warp into each world, descend the depth axis (the real scroll, so the
 * camera spring + deep-field reveal + diagram fly-through all happen
 * exactly as if a human were driving), pull back, jump to the next.
 * Any human input (wheel, pointer, key) hands the stick back instantly.
 */

let tl: gsap.core.Timeline | null = null;
const scrollProxy = { y: 0 };
let detach: (() => void) | null = null;

const maxScroll = () =>
  Math.max(1, document.documentElement.scrollHeight - window.innerHeight);

export function stopTour() {
  if (!usePortfolio.getState().tourActive) return;
  tl?.kill();
  tl = null;
  detach?.();
  detach = null;
  usePortfolio.setState({ tourActive: false });
}

export function startTour() {
  const s = usePortfolio.getState();
  if (s.tourActive) return;
  usePortfolio.setState({ tourActive: true, selectedNode: null });

  const applyScroll = () => window.scrollTo(0, scrollProxy.y * maxScroll());

  tl = gsap.timeline({ onComplete: stopTour });
  for (const id of sectionIds) {
    tl.add(() => {
      scrollProxy.y = 0;
      warpTo(id); // no-op if already there (the first stop)
    });
    // descend to 72% — past the deep-field reveal, into the diagrams
    tl.to(scrollProxy, {
      y: 0.72,
      duration: 6.5,
      ease: "power1.inOut",
      delay: 0.9,
      onUpdate: applyScroll,
    });
    // breathe at depth, then pull back for the next jump
    tl.to(scrollProxy, {
      y: 0,
      duration: 3,
      ease: "power2.inOut",
      delay: 0.6,
      onUpdate: applyScroll,
    });
  }

  /* human input reclaims the stick — attached a beat later so the
     click that started the tour doesn't immediately end it */
  const timer = window.setTimeout(() => {
    const bail = () => stopTour();
    window.addEventListener("wheel", bail, { passive: true });
    window.addEventListener("pointerdown", bail, { passive: true });
    window.addEventListener("keydown", bail);
    window.addEventListener("touchstart", bail, { passive: true });
    detach = () => {
      window.removeEventListener("wheel", bail);
      window.removeEventListener("pointerdown", bail);
      window.removeEventListener("keydown", bail);
      window.removeEventListener("touchstart", bail);
    };
  }, 400);
  const prevDetach = detach;
  detach = () => {
    window.clearTimeout(timer);
    prevDetach?.();
  };
}
