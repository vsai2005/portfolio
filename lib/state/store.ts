"use client";

import { create } from "zustand";
import { site, starfield } from "@/lib/content";

/**
 * THE store (Layer A mounts it; Layers B and C read it).
 *
 * Contract — Invariant 5: per-frame consumers (camera rig, star layers,
 * post pipeline, HUD gauges) read via `usePortfolio.getState()` inside
 * rAF/useFrame. Reactive `usePortfolio(selector)` subscriptions are for
 * DISCRETE state only (section changes, modal open, mute…). Continuous
 * values written 60×/s (zoomProgress) must never drive React renders.
 */

export type SelectedNode = { worldId: string; nodeId: string } | null;

export interface PortfolioState {
  /* navigation */
  activeSection: string;
  isWarping: boolean;

  /* zoom-depth system (0–1 normalized) */
  zoomTarget: number; // input intent (scroll progress / terminal / pinch)
  zoomProgress: number; // spring-damped output — read transiently

  /* camera rig inputs */
  baseZ: number;
  baseFOV: number;

  /* environment (detected once at boot) */
  isMobile: boolean;
  reducedMotion: boolean;
  webgpu: boolean | null; // null until the renderer reports
  /** set true by PerfGovernor when measured fps can't hold the full
      pipeline — DoF/volumetrics unmount, bloom stays (one-way switch) */
  gpuLite: boolean;

  /* audio */
  isMuted: boolean;
  audioReady: boolean;

  /* diagram interaction */
  selectedNode: SelectedNode;

  /* overlay chrome */
  terminalOpen: boolean;

  /* cinema systems */
  tourActive: boolean; // autopilot director-cut flight
  photoMode: boolean; // chrome hidden, click captures a still
  cvOpen: boolean; // recruiter mode — clean printable CV overlay

  /* actions */
  setActiveSection: (id: string) => void;
  setWarping: (v: boolean) => void;
  setZoomTarget: (v: number) => void;
  nudgeZoomTarget: (dv: number) => void;
  setEnvironment: (env: { isMobile: boolean; reducedMotion: boolean }) => void;
  setWebgpu: (v: boolean) => void;
  setMuted: (v: boolean) => void;
  setAudioReady: (v: boolean) => void;
  selectNode: (sel: SelectedNode) => void;
  setTerminalOpen: (v: boolean) => void;
  setTourActive: (v: boolean) => void;
  setPhotoMode: (v: boolean) => void;
  setCvOpen: (v: boolean) => void;
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export const usePortfolio = create<PortfolioState>()((set, get) => ({
  activeSection: "intro",
  isWarping: false,

  zoomTarget: 0,
  zoomProgress: 0,

  baseZ: starfield.camera.baseZ,
  baseFOV: starfield.camera.baseFOV,

  isMobile: false,
  reducedMotion: false,
  webgpu: null,
  gpuLite: false,

  isMuted: false,
  audioReady: false,

  selectedNode: null,
  terminalOpen: false,
  tourActive: false,
  photoMode: false,
  cvOpen: false,

  setActiveSection: (id) => {
    if (!site.sections.some((s) => s.id === id)) return;
    set({ activeSection: id, selectedNode: null });
  },
  setWarping: (v) => set({ isWarping: v }),
  setZoomTarget: (v) => {
    if (get().isWarping) return; // gated by isWarping (Invariant 6)
    set({ zoomTarget: clamp01(v) });
  },
  nudgeZoomTarget: (dv) => {
    if (get().isWarping) return;
    set({ zoomTarget: clamp01(get().zoomTarget + dv) });
  },
  setEnvironment: (env) => set(env),
  setWebgpu: (v) => set({ webgpu: v }),
  setMuted: (v) => set({ isMuted: v }),
  setAudioReady: (v) => set({ audioReady: v }),
  selectNode: (sel) => set({ selectedNode: sel }),
  setTerminalOpen: (v) => set({ terminalOpen: v }),
  setTourActive: (v) => set({ tourActive: v }),
  setPhotoMode: (v) => set({ photoMode: v }),
  setCvOpen: (v) => set({ cvOpen: v }),
}));

/** Transient escape hatch for per-frame code paths. */
export const getPortfolio = usePortfolio.getState;
