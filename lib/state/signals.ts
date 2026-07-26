"use client";

/**
 * Continuous, 60fps-mutated signals. These are deliberately NOT React
 * state and NOT Zustand slices: GSAP tweens mutate them, the camera rig
 * and post pipeline read them inside useFrame. This is the cheapest
 * possible transient channel — no listeners, no selectors, no renders.
 *
 * Ownership map (who WRITES each signal):
 *   warp.*      → lib/motion/warp.ts (the single warpTo timeline)
 *   pointer.*   → components/ui/Cursor.tsx (pointermove)
 *   focus.*     → components/three/worlds/DiagramGraph.tsx (node fly-to)
 *   zoomSpring  → components/three/CameraRig.tsx (spring integrator)
 * Everyone else only READS.
 */

export const warp = {
  /** -1…1 camera dash along -Z; 0 at rest, 1 at peak-out, -1 re-entry */
  dash: 0,
  /** 0…1 post-FX intensity (radial blur, chroma, FOV kick) */
  boost: 0,
  /** destination accent — the hyperspace tunnel wears the target
      world's color (written by warpTo) */
  tint: { r: 0.45, g: 0.7, b: 1.0 },
};

export const pointer = {
  /** normalized -1…1 viewport coords (parallax intent) */
  nx: 0,
  ny: 0,
  /** 0…1 UV coords for the lensing shader (origin bottom-left) */
  u: 0.5,
  v: 0.5,
  /** true while a fine pointer has moved at least once */
  active: false,
  /** true while hovering an interactive 3D node (cursor ring grows) */
  hover3d: false,
};

export const focus = {
  /** world-space point the camera leans toward / looks at */
  x: 0,
  y: 0,
  z: 0,
  /** 0…1 blend written by GSAP on node select / deselect */
  strength: 0,
};

/**
 * Free-look orbit (perspective) intent — written by useZoomControl
 * (two-finger drag on touch, empty-space mouse drag on desktop), spring-
 * integrated by CameraRig into the look direction. Radians, clamped.
 */
export const orbit = {
  yaw: 0,
  pitch: 0,
  vyaw: 0,
  vpitch: 0,
  targetYaw: 0,
  targetPitch: 0,
};

export const ORBIT_MAX_YAW = 0.6;
export const ORBIT_MAX_PITCH = 0.38;

export function nudgeOrbit(dYaw: number, dPitch: number) {
  orbit.targetYaw = Math.min(
    ORBIT_MAX_YAW,
    Math.max(-ORBIT_MAX_YAW, orbit.targetYaw + dYaw),
  );
  orbit.targetPitch = Math.min(
    ORBIT_MAX_PITCH,
    Math.max(-ORBIT_MAX_PITCH, orbit.targetPitch + dPitch),
  );
}

export function resetOrbit() {
  orbit.targetYaw = 0;
  orbit.targetPitch = 0;
}

/**
 * Opening-shot offset — extra camera pull-back tweened to 0 by
 * lib/motion/warp.ts playOpening() on first load. The rig adds it to Z,
 * so the session begins as a flight INTO the scene, not a static frame.
 */
export const arrival = { back: 0 };

/** Spring integrator scratch state (owned by CameraRig). */
export const zoomSpring = { value: 0, velocity: 0 };
export const parallaxSpring = { x: 0, y: 0, vx: 0, vy: 0 };

/** Reset transient motion when a warp swaps worlds. */
export function resetFocus() {
  focus.strength = 0;
}
