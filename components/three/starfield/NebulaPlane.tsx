"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import {
  AdditiveBlending,
  Color,
  PlaneGeometry,
  ShaderMaterial,
} from "three";
import { starfield } from "@/lib/content";
import { usePortfolio } from "@/lib/state/store";
import { NEBULA_FRAGMENT, NEBULA_VERTEX } from "@/shaders/nebula";

/** Procedural nebula sprites layer — opacity fades slightly on zoom ("recedes"). */
export default function NebulaPlane() {
  const cfg = starfield.layers.nebula;

  const { geometry, material } = useMemo(() => {
    const geometry = new PlaneGeometry(cfg.size, cfg.size * 0.56, 1, 1);
    const material = new ShaderMaterial({
      vertexShader: NEBULA_VERTEX,
      fragmentShader: NEBULA_FRAGMENT,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uZoom: { value: 0 },
        uOpacity: { value: cfg.opacity },
        uRecede: { value: cfg.recede },
        uCool: { value: new Color(starfield.temperature.cool).multiplyScalar(0.22) },
        uWarm: { value: new Color(starfield.temperature.warm).multiplyScalar(0.16) },
        uViolet: { value: new Color("#8a6cff").multiplyScalar(0.15) },
      },
    });
    return { geometry, material };
  }, [cfg]);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  useFrame((_, dt) => {
    material.uniforms.uTime.value += Math.min(dt, 1 / 30);
    material.uniforms.uZoom.value = usePortfolio.getState().zoomProgress;
  });

  return (
    <mesh
      geometry={geometry}
      material={material}
      position={[0, 0, cfg.z]}
      frustumCulled={false}
    />
  );
}
