"use client";

import { starfield } from "@/lib/content";

export interface SpringConfig {
  mass: number;
  stiffness: number;
  damping: number;
}

/**
 * Shared physics — zoom spring and cursor ring use IDENTICAL constants
 * (mass 1, stiffness 80, damping 12), sourced from starfield.json and
 * tunable live on the /rig route before being baked back into the file.
 */
export const SPRING: SpringConfig = { ...starfield.spring };

/** Max dt so a background-tab hiccup can't explode the integrator. */
const MAX_DT = 1 / 30;

/**
 * Semi-implicit Euler spring step. Mutates nothing; returns next state.
 * ζ = damping / (2√(k·m)) ≈ 0.67 with the defaults → a slight, cinematic
 * overshoot rather than a mechanical snap.
 */
export function springStep(
  current: number,
  velocity: number,
  target: number,
  dt: number,
  cfg: SpringConfig = SPRING,
): [number, number] {
  const t = Math.min(dt, MAX_DT);
  const accel =
    ((target - current) * cfg.stiffness - velocity * cfg.damping) / cfg.mass;
  const v = velocity + accel * t;
  const c = current + v * t;
  return [c, v];
}

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
export const damp = (a: number, b: number, lambda: number, dt: number) =>
  lerp(a, b, 1 - Math.exp(-lambda * dt));
