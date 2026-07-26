"use client";

import { Environment, Lightformer } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { Color } from "three";
import { starfield } from "@/lib/content";
import { detectEnv } from "@/lib/hooks/env";
import Backdrop from "./Backdrop";
import CameraRig from "./CameraRig";
import PerfGovernor from "./PerfGovernor";
import PostFX from "./effects/PostFX";
import WarpStreaks from "./effects/WarpStreaks";
import DeepFieldRelics from "./starfield/DeepFieldRelics";
import NebulaPlane from "./starfield/NebulaPlane";
import StarField from "./starfield/StarField";
import VolumetricClouds from "./starfield/VolumetricClouds";
import WorldRouter from "./worlds/WorldRouter";

/**
 * Layer B — the 3D engine. ONE persistent <Canvas>, created at session
 * start and never torn down (Invariant 1). Sections swap scene graphs
 * inside it via <WorldRouter/>; the camera is written exclusively by
 * <CameraRig/> (Invariant 2).
 *
 * Render path note: this build ships the rock-solid WebGL2 path with
 * hand-written GLSL. The shader logic is deliberately isolated in
 * /shaders so it can be re-authored once as TSL node materials for
 * Three's WebGPURenderer without touching any component — see README.
 */
export default function SceneRoot() {
  const env = detectEnv();

  return (
    <div className="fixed inset-0 z-0" aria-hidden="true">
      <Canvas
        dpr={[1, 2]} /* cap device pixel ratio at 2 (PRD 8.2) */
        gl={{
          antialias: !env.isMobile,
          alpha: false,
          powerPreference: "high-performance",
          stencil: false,
          // photo mode captures the frame; disabled on mobile — it's a
          // known iOS Safari flicker trigger
          preserveDrawingBuffer: !env.isMobile,
        }}
        camera={{
          fov: starfield.camera.baseFOV,
          near: starfield.camera.near,
          far: starfield.camera.far,
          position: [0, 0, starfield.camera.baseZ],
        }}
        onCreated={({ gl }) => {
          gl.setClearColor(new Color("#05060a"), 1);
        }}
        frameloop="always"
      >
        <ambientLight intensity={0.35} />
        <directionalLight position={[6, 8, 10]} intensity={0.9} />
        <directionalLight position={[-8, -4, 6]} intensity={0.25} color="#7ab8ff" />

        {/* Local IBL — a tiny studio of Lightformers rendered once into a
            PMREM cubemap. Gives every physical material real reflections
            (clearcoat highlights, iridescence) with zero network assets. */}
        <Environment resolution={256} frames={1} environmentIntensity={0.65}>
          <Lightformer
            intensity={2.2}
            color="#7ab8ff"
            position={[0, 6, -9]}
            scale={[12, 8, 1]}
          />
          <Lightformer
            intensity={0.9}
            color="#ffb27a"
            position={[-9, -2, -4]}
            scale={[7, 4, 1]}
          />
          <Lightformer
            intensity={0.7}
            color="#39ff8b"
            position={[10, 1, -2]}
            scale={[5, 5, 1]}
          />
          <Lightformer
            intensity={0.5}
            color="#e8ecf5"
            position={[0, -1, 11]}
            scale={[9, 6, 1]}
          />
        </Environment>

        <CameraRig />
        <PerfGovernor />
        <Backdrop />
        <NebulaPlane />
        <DeepFieldRelics />
        <StarField />
        <VolumetricClouds />
        <WorldRouter />
        <WarpStreaks />
        <PostFX />
      </Canvas>
    </div>
  );
}
