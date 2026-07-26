"use client";

import { useFrame } from "@react-three/fiber";
import type { PerspectiveCamera } from "three";
import { Vector3 } from "three";
import { getAudio } from "@/lib/audio/AudioEngine";
import { starfield } from "@/lib/content";
import { springStep } from "@/lib/motion/springs";
import {
  arrival,
  focus,
  orbit,
  parallaxSpring,
  pointer,
  warp,
  zoomSpring,
} from "@/lib/state/signals";
import { usePortfolio } from "@/lib/state/store";

/**
 * THE camera rig — the ONLY code in the codebase that writes to
 * `camera.position` and `camera.fov` (Invariant 2). Every frame it
 * composes one transform from independent, transiently-read inputs:
 *
 *   position.z = baseZ − zoomOffset − warpDash          (discrete + spring + timeline)
 *   position.xy = micro-parallax spring                 (±microMax, cursor intent)
 *   fov        = baseFOV − zoomOffset·dolly + warpKick  (subtle dolly-zoom)
 *   …all lerped toward a node-focus pose when a diagram node is open.
 *
 * Everything is read via getState()/signals inside useFrame — zero React
 * re-renders on continuous input (Invariant 5). New camera modes plug in
 * as additional store inputs; the rig itself never needs rewriting.
 */

const basePos = new Vector3();
const focusPos = new Vector3();
const lookBase = new Vector3();
const lookFocus = new Vector3();
const look = new Vector3();

export default function CameraRig() {
  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 1 / 30);
    const s = usePortfolio.getState();
    const cam = state.camera as PerspectiveCamera;

    /* 1 — zoom spring: input intent → damped progress (0–1) */
    if (s.reducedMotion) {
      zoomSpring.value = s.zoomTarget; // snap to target, no easing
      zoomSpring.velocity = 0;
    } else {
      const [v, vel] = springStep(
        zoomSpring.value,
        zoomSpring.velocity,
        s.zoomTarget,
        dt,
      );
      zoomSpring.value = Math.min(1, Math.max(0, v));
      zoomSpring.velocity = vel;
    }
    if (Math.abs(zoomSpring.value - s.zoomProgress) > 1e-4) {
      usePortfolio.setState({ zoomProgress: zoomSpring.value });
    }
    const zoomOffset = zoomSpring.value * starfield.zoom.max;

    /* 2 — micro-parallax spring (identical physics to the zoom spring) */
    const wantX =
      s.reducedMotion || !pointer.active
        ? 0
        : pointer.nx * starfield.parallax.microMax;
    const wantY =
      s.reducedMotion || !pointer.active
        ? 0
        : pointer.ny * starfield.parallax.microMax * 0.7;
    {
      const [x, vx] = springStep(parallaxSpring.x, parallaxSpring.vx, wantX, dt);
      const [y, vy] = springStep(parallaxSpring.y, parallaxSpring.vy, wantY, dt);
      parallaxSpring.x = x;
      parallaxSpring.vx = vx;
      parallaxSpring.y = y;
      parallaxSpring.vy = vy;
    }

    /* 3 — free-look orbit spring (two-finger drag / empty-space drag) */
    if (s.reducedMotion) {
      orbit.yaw = orbit.targetYaw;
      orbit.pitch = orbit.targetPitch;
      orbit.vyaw = 0;
      orbit.vpitch = 0;
    } else {
      const [oy, ovy] = springStep(orbit.yaw, orbit.vyaw, orbit.targetYaw, dt);
      const [op, ovp] = springStep(
        orbit.pitch,
        orbit.vpitch,
        orbit.targetPitch,
        dt,
      );
      orbit.yaw = oy;
      orbit.vyaw = ovy;
      orbit.pitch = op;
      orbit.vpitch = ovp;
    }

    /* 4 — compose the single camera write (arrival = opening flight) */
    const z =
      s.baseZ +
      arrival.back -
      zoomOffset -
      warp.dash * starfield.warp.dashDistance;
    basePos.set(parallaxSpring.x, parallaxSpring.y, z);
    /* forward vector rotated by orbit yaw (Y) and pitch (X); at rest
       (0,0) this reduces exactly to the old straight-ahead look */
    {
      const cp = Math.cos(orbit.pitch);
      lookBase.set(
        basePos.x + parallaxSpring.x * 3 - Math.sin(orbit.yaw) * cp * 120,
        basePos.y + parallaxSpring.y * 2 + Math.sin(orbit.pitch) * 120,
        basePos.z - Math.cos(orbit.yaw) * cp * 120,
      );
    }

    if (focus.strength > 0.001) {
      focusPos.set(
        focus.x * 0.8,
        focus.y * 0.8 + starfield.focus.lift,
        focus.z + starfield.focus.dolly,
      );
      lookFocus.set(focus.x, focus.y, focus.z);
      basePos.lerp(focusPos, focus.strength);
      look.copy(lookBase).lerp(lookFocus, focus.strength);
    } else {
      look.copy(lookBase);
    }

    cam.position.copy(basePos);
    cam.lookAt(look);
    cam.fov =
      s.baseFOV -
      zoomOffset * starfield.dollyFactor +
      warp.boost * starfield.warp.fovKick;
    cam.updateProjectionMatrix();

    /* 5 — audio coupling: drone pitch follows depth + scroll velocity */
    getAudio()?.frame(zoomSpring.value, Math.abs(zoomSpring.velocity));
  }, -10); // rig runs before every other useFrame consumer

  return null;
}
