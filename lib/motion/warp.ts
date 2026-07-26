"use client";

import gsap from "gsap";
import { CustomEase } from "gsap/CustomEase";
import { Color } from "three";
import { getAudio } from "@/lib/audio/AudioEngine";
import { projectById, sectionById, starfield } from "@/lib/content";
import {
  arrival,
  orbit,
  resetFocus,
  resetOrbit,
  warp as warpSig,
} from "@/lib/state/signals";
import { usePortfolio } from "@/lib/state/store";

/**
 * ONE reusable code path for every navigation element (FR-2).
 *
 *   1. isWarping = true → zoom + pointer input ignored, cards implode
 *      (Layer C listens reactively and runs its exit choreography)
 *   2. dash 0→1 on cubic-bezier(0.7,0,…) — camera accelerates forward
 *   3. boost 0→1 drives post-FX (radial blur, chroma, FOV kick)
 *   4. at peak: outgoing scene unmounts (R3F cleanup disposes its GPU
 *      resources), activeSection swaps, dash jumps to -1
 *   5. dash -1→0 on (…,0.2,1) — camera decelerates into the new world
 *   6. boost → 0, isWarping = false. Total runtime 400–600ms.
 */

let registered = false;
function ensureEases() {
  if (registered) return;
  gsap.registerPlugin(CustomEase);
  // cubic-bezier(0.7, 0, 0.2, 1) split at the scene-swap midpoint:
  CustomEase.create("warpIn", "0.7,0,1,1");
  CustomEase.create("warpOut", "0,0,0.2,1");
  registered = true;
}

/** Overlay scroll container registers its reset so arrival = depth 0. */
let scrollReset: (() => void) | null = null;
export function registerScrollReset(fn: (() => void) | null) {
  scrollReset = fn;
}

let timeline: gsap.core.Timeline | null = null;

/**
 * The opening shot — once per load, the camera starts ~90 units out,
 * looking slightly off-axis, and sweeps into the framing over ~4s while
 * the boot splash dissolves. Reduced motion: no flight, instant frame.
 */
let openingPlayed = false;
export function playOpening() {
  if (openingPlayed) return;
  openingPlayed = true;
  if (usePortfolio.getState().reducedMotion) return;
  arrival.back = 44;
  orbit.yaw = -0.34; // settle to 0 via the rig's orbit spring
  gsap.to(arrival, { back: 0, duration: 4.2, ease: "power3.out" });
}

export function warpTo(sectionId: string): boolean {
  const store = usePortfolio.getState();
  if (store.isWarping) return false;
  if (sectionId === store.activeSection) return false;
  if (!sectionById.has(sectionId)) return false;

  ensureEases();
  const D = starfield.warp.duration;

  // the tunnel wears the destination's color
  const accent = projectById.get(sectionId)?.theme.accent ?? "#39ff8b";
  const tint = new Color(accent);
  warpSig.tint.r = tint.r;
  warpSig.tint.g = tint.g;
  warpSig.tint.b = tint.b;

  usePortfolio.setState({ isWarping: true, selectedNode: null });
  resetFocus();
  resetOrbit();
  getAudio()?.sfx("warp");

  const swap = () => {
    usePortfolio.setState({ activeSection: sectionId, zoomTarget: 0 });
    scrollReset?.();
    getAudio()?.crossfadeBed(sectionId);
  };

  /* Reduced motion: the FEATURE stays, the motion goes — an immediate
     threshold cutover with no dash, no post-FX. */
  if (store.reducedMotion) {
    swap();
    window.setTimeout(
      () => usePortfolio.setState({ isWarping: false }),
      180,
    );
    return true;
  }

  timeline?.kill();
  warpSig.dash = 0;
  warpSig.boost = 0;

  timeline = gsap
    .timeline({
      onComplete: () => {
        warpSig.dash = 0;
        warpSig.boost = 0;
        usePortfolio.setState({ isWarping: false });
      },
    })
    // acceleration + FX in
    .to(warpSig, { dash: 1, duration: D * 0.5, ease: "warpIn" }, 0)
    .to(warpSig, { boost: 1, duration: D * 0.45, ease: "warpIn" }, 0)
    // peak warp: swap scene graphs inside the persistent canvas
    .add(() => {
      swap();
      warpSig.dash = -1; // re-enter from behind the new world's base
    })
    // deceleration + FX out
    .to(warpSig, { dash: 0, duration: D * 0.5, ease: "warpOut" })
    .to(warpSig, { boost: 0, duration: D * 0.45, ease: "warpOut" }, `<+=${D * 0.05}`);

  return true;
}
