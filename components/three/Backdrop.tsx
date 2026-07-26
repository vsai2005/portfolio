"use client";

import { useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import {
  BackSide,
  CanvasTexture,
  Mesh,
  MeshBasicMaterial,
  SphereGeometry,
  SRGBColorSpace,
  Texture,
  TextureLoader,
} from "three";
import { starfield } from "@/lib/content";

/**
 * The deepest layer — a fixed backdrop that ignores zoom (PRD 4.2).
 * Ships with a generated Milky Way band so the repo needs zero binary
 * assets; drop a real NASA/ESO panorama at /public/textures/milkyway.jpg
 * and it is picked up automatically (KTX2 preprocessing notes in README).
 */

function paintMilkyWay(): CanvasTexture {
  const w = 1024;
  const h = 512;
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  const g = cv.getContext("2d");
  if (!g) return new CanvasTexture(cv);

  g.fillStyle = "#05060a";
  g.fillRect(0, 0, w, h);

  // faint galactic band along a diagonal
  g.save();
  g.translate(w / 2, h / 2);
  g.rotate(-0.32);
  const band = g.createLinearGradient(0, -110, 0, 110);
  band.addColorStop(0, "rgba(10,13,22,0)");
  band.addColorStop(0.5, "rgba(38,46,74,0.5)");
  band.addColorStop(1, "rgba(10,13,22,0)");
  g.fillStyle = band;
  g.fillRect(-w, -140, w * 2, 280);

  // cloudy structure
  for (let i = 0; i < 240; i++) {
    const x = (Math.random() - 0.5) * w * 1.6;
    const y = (Math.random() - 0.5) * 150;
    const r = 12 + Math.random() * 60;
    const warm = Math.random() < 0.25;
    const a = 0.015 + Math.random() * 0.05;
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(
      0,
      warm ? `rgba(255,178,122,${a})` : `rgba(157,184,255,${a})`,
    );
    grad.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = grad;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();

  // distant pinprick stars
  for (let i = 0; i < 900; i++) {
    const a = Math.random() * 0.55 + 0.08;
    g.fillStyle = `rgba(232,236,245,${a})`;
    const s = Math.random() < 0.94 ? 1 : 2;
    g.fillRect(Math.random() * w, Math.random() * h, s, s);
  }

  const tex = new CanvasTexture(cv);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

export default function Backdrop() {
  const meshRef = useRef<Mesh>(null);
  const gl = useThree((s) => s.gl);

  const { geometry, material, procedural } = useMemo(() => {
    const procedural = paintMilkyWay();
    const geometry = new SphereGeometry(
      starfield.layers.backdrop.radius,
      48,
      32,
    );
    const material = new MeshBasicMaterial({
      map: procedural,
      side: BackSide,
      depthWrite: false,
      fog: false,
    });
    return { geometry, material, procedural };
  }, []);

  useEffect(() => {
    let upgraded: Texture | null = null;
    new TextureLoader().load(
      "/textures/milkyway.jpg",
      (tex) => {
        tex.colorSpace = SRGBColorSpace;
        // max anisotropy — keeps the panorama crisp at glancing angles
        tex.anisotropy = gl.capabilities.getMaxAnisotropy();
        upgraded = tex;
        material.map = tex;
        material.needsUpdate = true;
      },
      undefined,
      () => {}, // no file — the procedural sky stays
    );
    return () => {
      geometry.dispose();
      material.dispose();
      procedural.dispose();
      upgraded?.dispose();
    };
  }, [geometry, material, procedural, gl]);

  return (
    <mesh
      ref={meshRef}
      geometry={geometry}
      material={material}
      rotation={[0.1, 0, 0.22]}
      renderOrder={-10}
    />
  );
}
