"use client";

import { useFrame, useLoader } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import {
  AdditiveBlending,
  Mesh,
  MeshBasicMaterial,
  SRGBColorSpace,
  TextureLoader,
} from "three";
import { usePortfolio } from "@/lib/state/store";

/**
 * REAL James Webb Space Telescope imagery, floating in the deep field —
 * the Cosmic Cliffs of Carina (weic2205a) and the Pillars of Creation
 * (weic2216b), NASA/ESA/CSA/STScI. Feathered-alpha planes at different
 * depths fade in as the descent approaches the deep reveal, so diving
 * past 40% zoom means the actual Pillars of Creation drift out of the
 * dark. Additive over the void; parallax comes free from real depth.
 */

const RELICS = [
  {
    url: "/textures/pillars.webp",
    position: [-34, 10, -80] as [number, number, number],
    scale: [34, 42, 1] as [number, number, number],
    rotation: 0.08,
    drift: 0.0035,
    maxOpacity: 0.85,
  },
  {
    url: "/textures/carina.webp",
    position: [38, -10, -110] as [number, number, number],
    scale: [58, 33, 1] as [number, number, number],
    rotation: -0.05,
    drift: -0.0025,
    maxOpacity: 0.8,
  },
];

function Relic({ spec }: { spec: (typeof RELICS)[number] }) {
  const meshRef = useRef<Mesh>(null);
  const texture = useLoader(TextureLoader, spec.url);
  texture.colorSpace = SRGBColorSpace;

  const material = useMemo(
    () =>
      new MeshBasicMaterial({
        map: texture,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: AdditiveBlending,
      }),
    [texture],
  );

  useFrame(({ clock }) => {
    const zoom = usePortfolio.getState().zoomProgress;
    // surfacing from the dark as the descent deepens
    const t = Math.min(1, Math.max(0, (zoom - 0.38) / 0.3));
    material.opacity = t * t * (3 - 2 * t) * spec.maxOpacity;
    const mesh = meshRef.current;
    if (mesh) mesh.rotation.z = spec.rotation + clock.elapsedTime * spec.drift * 0.1;
  });

  return (
    <mesh
      ref={meshRef}
      material={material}
      position={spec.position}
      scale={spec.scale}
      renderOrder={-4}
      raycast={() => null}
    >
      <planeGeometry args={[1, 1, 1, 1]} />
    </mesh>
  );
}

export default function DeepFieldRelics() {
  return (
    <>
      {RELICS.map((r) => (
        <Relic key={r.url} spec={r} />
      ))}
    </>
  );
}
