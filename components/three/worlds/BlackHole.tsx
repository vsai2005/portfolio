"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import {
  AdditiveBlending,
  Color,
  DoubleSide,
  PlaneGeometry,
  ShaderMaterial,
} from "three";
import { DISK_FRAGMENT, DISK_VERTEX } from "@/shaders/blackhole";
import { detectEnv } from "@/lib/hooks/env";
import { usePortfolio } from "@/lib/state/store";
import GlowShell from "../effects/GlowShell";
import LensedBlackHole from "./LensedBlackHole";

/**
 * The singularity (intro centerpiece). Three cheats add up to Gargantua:
 *
 *   1. an opaque pure-black sphere — the event horizon — depth-writes
 *      first, so the disk vanishes behind it
 *   2. a tilted horizontal accretion disk (DISK_FRAGMENT)
 *   3. the same shader on a dimmer camera-facing ring — the fake
 *      gravitationally-lensed image arcing over the poles
 *   4. a tight white-hot GlowShell right at the horizon: the photon ring
 *
 * Disk materials are built manually and disposed on unmount
 * (Invariant 4); the sphere + geometry declared in JSX auto-dispose.
 */

const HOLE_R = 1.0; // event horizon radius; disk radii scale from it
const DISK_OUTER = 4.2;
const DISK_INNER = 1.35;

function makeDiskMaterial(accent: string, gain: number): ShaderMaterial {
  return new ShaderMaterial({
    vertexShader: DISK_VERTEX,
    fragmentShader: DISK_FRAGMENT,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
    uniforms: {
      uTime: { value: Math.random() * 50 },
      uInner: { value: DISK_INNER / DISK_OUTER },
      uGain: { value: gain },
      uHot: { value: new Color("#fff7e6") },
      uMid: { value: new Color("#ffb27a") },
      uEdge: { value: new Color(accent) },
    },
  });
}

export default function BlackHole({ accent }: { accent: string }) {
  /* full machines get TRUE geodesic lensing; mobile/lite keep the fake */
  const gpuLite = usePortfolio((s) => s.gpuLite);
  const isMobile = useMemo(() => detectEnv().isMobile, []);

  const { geometry, diskMat, ringMat } = useMemo(() => {
    const geometry = new PlaneGeometry(DISK_OUTER * 2, DISK_OUTER * 2, 1, 1);
    return {
      geometry,
      diskMat: makeDiskMaterial(accent, 1.0),
      ringMat: makeDiskMaterial(accent, 0.5),
    };
  }, [accent]);

  useEffect(() => {
    return () => {
      geometry.dispose();
      diskMat.dispose();
      ringMat.dispose();
    };
  }, [geometry, diskMat, ringMat]);

  useFrame((_, dt) => {
    const step = Math.min(dt, 1 / 30);
    diskMat.uniforms.uTime.value += step;
    ringMat.uniforms.uTime.value += step;
  });

  if (!isMobile && !gpuLite) return <LensedBlackHole accent={accent} />;

  return (
    <group>
      {/* event horizon — writes depth first so the disk hides behind it */}
      <mesh renderOrder={0}>
        <sphereGeometry args={[HOLE_R, 48, 32]} />
        <meshBasicMaterial color="#000003" />
      </mesh>

      {/* photon ring hugging the horizon */}
      <GlowShell
        radius={HOLE_R}
        scale={1.07}
        color="#eafff2"
        intensity={2.4}
        power={5}
      />

      {/* accretion disk — tilted toward the lens */}
      <mesh
        geometry={geometry}
        material={diskMat}
        rotation={[-Math.PI / 2 + 0.22, 0, 0]}
        renderOrder={2}
        raycast={() => null}
      />

      {/* fake lensed image — camera-facing, dimmer, slightly smaller */}
      <mesh
        geometry={geometry}
        material={ringMat}
        scale={0.78}
        renderOrder={2}
        raycast={() => null}
      />
    </group>
  );
}
