"use client";

import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import { usePortfolio } from "@/lib/state/store";

/**
 * Adaptive quality — measures REAL frame rate on this machine instead of
 * guessing from a GPU allowlist. Skips 90 warm-up frames (shader
 * compilation, first paints, the opening flight starting), samples the
 * next 180, and if the average can't hold ~34fps flips the one-way
 * `gpuLite` store flag: DoF + volumetric clouds unmount, bloom + tone
 * mapping stay. A cinematic slideshow is worse than a lighter film.
 */

const WARMUP_FRAMES = 90;
const SAMPLE_FRAMES = 180;
const MIN_FPS = 34;

export default function PerfGovernor() {
  const frames = useRef(0);
  const acc = useRef(0);
  const done = useRef(false);

  useFrame((_, rawDt) => {
    if (done.current) return;
    frames.current++;
    if (frames.current <= WARMUP_FRAMES) return;
    acc.current += rawDt;
    const sampled = frames.current - WARMUP_FRAMES;
    if (sampled < SAMPLE_FRAMES) return;
    done.current = true;
    const fps = sampled / Math.max(acc.current, 1e-3);
    if (fps < MIN_FPS && !usePortfolio.getState().gpuLite) {
      console.info(
        `[perf] measured ${fps.toFixed(0)}fps — engaging lite pipeline`,
      );
      usePortfolio.setState({ gpuLite: true });
    }
  });

  return null;
}
