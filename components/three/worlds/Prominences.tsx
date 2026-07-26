"use client";

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import type { MeshBasicMaterial } from "three";
import { AdditiveBlending, Color } from "three";

/**
 * Solar prominences — magnetic arcs of plasma looping off the star's
 * limb, each breathing on its own rhythm. HDR (toneMapped off, ×2.2)
 * so the bloom pass ignites them; the whole group rides the parent
 * sun's rotation. JSX geometry → R3F auto-disposal.
 */

const ARCS = [
  { rot: [0.2, 0, 0.45] as const, arc: 1.3, r: 1.26, tube: 0.03 },
  { rot: [1.25, 1.1, 0] as const, arc: 0.9, r: 1.34, tube: 0.022 },
  { rot: [-0.4, 2.2, 0.9] as const, arc: 1.6, r: 1.2, tube: 0.026 },
  { rot: [2.1, -0.7, 1.6] as const, arc: 0.7, r: 1.42, tube: 0.018 },
];

export default function Prominences({
  radius,
  accent,
}: {
  radius: number;
  accent: string;
}) {
  const mats = useRef<(MeshBasicMaterial | null)[]>([]);
  const hot = useMemo(
    () => new Color(accent).lerp(new Color("#fff0d0"), 0.4).multiplyScalar(2.2),
    [accent],
  );

  useFrame(({ clock }) => {
    for (let i = 0; i < ARCS.length; i++) {
      const m = mats.current[i];
      if (m)
        m.opacity =
          0.42 + 0.34 * Math.sin(clock.elapsedTime * (1.1 + i * 0.37) + i * 2.1);
    }
  });

  return (
    <group>
      {ARCS.map((a, i) => (
        <mesh key={i} rotation={[a.rot[0], a.rot[1], a.rot[2]]} raycast={() => null}>
          <torusGeometry args={[radius * a.r, radius * a.tube, 8, 48, a.arc]} />
          <meshBasicMaterial
            ref={(el) => {
              mats.current[i] = el;
            }}
            color={hot}
            transparent
            opacity={0.6}
            blending={AdditiveBlending}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      ))}
    </group>
  );
}
