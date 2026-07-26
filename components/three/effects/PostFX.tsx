"use client";

import { useFrame } from "@react-three/fiber";
import {
  Bloom,
  BrightnessContrast,
  ChromaticAberration,
  DepthOfField,
  EffectComposer,
  HueSaturation,
  Noise,
  ToneMapping,
  Vignette,
} from "@react-three/postprocessing";
import { BlendFunction, ToneMappingMode } from "postprocessing";
import { useMemo } from "react";
import { Vector2 } from "three";
import { detectEnv } from "@/lib/hooks/env";
import { warp } from "@/lib/state/signals";
import { usePortfolio } from "@/lib/state/store";

/**
 * The cinematic post pipeline — a film camera, not a game filter stack.
 * (No depth of field: in space photography everything sits at optical
 * infinity, so the physically-true look is EVERYTHING sharp — a DoF
 * pass only smeared the galaxy backdrop.)
 *
 *   Bloom      — HDR-thresholded; only true emitters glow
 *   Chroma     — subtle at rest, warp.boost tears the spectrum
 *   Noise      — premultiplied 35mm grain (blacks stay black)
 *   Vignette   — pulls the eye center-frame
 *   ToneMap    — ACES filmic
 *   Grade      — saturation lift + contrast: the graded plate
 *
 * All per-frame inputs are transient signals (Invariant 5).
 * Mobile: bloom + tone map only — 60fps is not negotiable.
 */
/* per-world grade — each destination is a different planet, and reads
   like one: warm gold for the sun world, clinical steel for MediGuard,
   twilight violet for the voyage… (hue in radians, subtle) */
const GRADES: Record<string, { hue: number; sat: number }> = {
  intro: { hue: 0, sat: 0.18 },
  heliosphere: { hue: 0.035, sat: 0.26 },
  mediguard: { hue: -0.045, sat: 0.14 },
  aadhavan: { hue: 0.015, sat: 0.24 },
  irrigation: { hue: -0.02, sat: 0.2 },
  skills: { hue: 0.01, sat: 0.2 },
  timeline: { hue: -0.035, sat: 0.17 },
  contact: { hue: 0.02, sat: 0.22 },
};

export default function PostFX() {
  const env = useMemo(() => detectEnv(), []);
  const gpuLite = usePortfolio((s) => s.gpuLite);
  const active = usePortfolio((s) => s.activeSection);
  const photoMode = usePortfolio((s) => s.photoMode);
  const grade = GRADES[active] ?? GRADES.intro;
  const chromaOffset = useMemo(() => new Vector2(0.0006, 0.0004), []);

  useFrame(() => {
    const kick = warp.boost * 0.0045;
    chromaOffset.set(0.0006 + kick, 0.0004 + kick * 0.6);
  });

  /* Mobile: NO composer at all. iOS Safari flickers with float
     framebuffers + backdrop-filter compositing; the renderer's built-in
     ACES tone mapping takes over and the scene stays rock solid. */
  if (env.isMobile) return null;

  if (gpuLite) {
    return (
      <EffectComposer multisampling={0}>
        <Bloom
          mipmapBlur
          intensity={0.85}
          luminanceThreshold={0.9}
          luminanceSmoothing={0.3}
          radius={0.7}
        />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      </EffectComposer>
    );
  }

  /* effect stack as an array — the composer's typing forbids
     conditional (false) children. Bokeh only exists in photo mode so
     interactive browsing stays tack sharp; the grade is per-world. */
  const effects = [
    <Bloom
      key="bloom"
      mipmapBlur
      intensity={1.25}
      luminanceThreshold={0.8}
      luminanceSmoothing={0.35}
      radius={0.85}
    />,
    <ChromaticAberration
      key="chroma"
      offset={chromaOffset}
      radialModulation
      modulationOffset={0.15}
    />,
    <Noise key="grain" premultiply blendFunction={BlendFunction.SCREEN} opacity={0.35} />,
    <Vignette key="vignette" offset={0.3} darkness={0.72} />,
    <ToneMapping key="tonemap" mode={ToneMappingMode.ACES_FILMIC} />,
    <HueSaturation key="grade-hs" hue={grade.hue} saturation={grade.sat} />,
    <BrightnessContrast key="grade-bc" brightness={0.01} contrast={0.14} />,
  ];
  if (photoMode) {
    effects.unshift(
      <DepthOfField
        key="dof"
        worldFocusDistance={46}
        worldFocusRange={26}
        bokehScale={3}
      />,
    );
  }

  return <EffectComposer multisampling={0}>{effects}</EffectComposer>;
}
