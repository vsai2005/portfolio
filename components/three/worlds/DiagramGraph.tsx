"use client";

import { Bvh, Html, Line } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import gsap from "gsap";
import { useCallback, useMemo, useRef } from "react";
import type { Mesh, MeshPhysicalMaterial } from "three";
import { Color, Vector3 } from "three";
import { getAudio } from "@/lib/audio/AudioEngine";
import { focus, pointer } from "@/lib/state/signals";
import { usePortfolio } from "@/lib/state/store";
import type { Project } from "@/lib/schema/content";

/**
 * The live, explorable node graph (PRD 4.8) — fully data-driven from
 * projects.json, nothing hardcoded. Nodes are individual meshes; pointer
 * intersection is BVH-accelerated via drei's <Bvh> (three-mesh-bvh).
 *
 * Hover → GSAP scale ×1.15 over 150ms + crystalline ping.
 * Click → GSAP flies the camera to face the node (via the `focus`
 * signal the rig composes — never a direct camera write) and the HTML
 * modal slides in (Layer C). Closing tweens the camera back.
 */

const tmp = new Vector3();

/**
 * A packet of light traveling an edge — the diagram reads as a LIVE
 * system, data flowing between components. HDR color (accent × 2.2)
 * crosses the bloom threshold, so each pulse is a moving spark.
 */
function EdgePulse({
  from,
  to,
  accent,
  offset,
}: {
  from: [number, number, number];
  to: [number, number, number];
  accent: string;
  offset: number;
}) {
  const ref = useRef<Mesh>(null);
  const hot = useMemo(() => new Color(accent).multiplyScalar(2.2), [accent]);

  useFrame(({ clock }) => {
    const mesh = ref.current;
    if (!mesh) return;
    const t = (clock.elapsedTime * 0.22 + offset) % 1;
    const e = t * t * (3 - 2 * t); // ease through the run
    mesh.position.set(
      from[0] + (to[0] - from[0]) * e,
      from[1] + (to[1] - from[1]) * e,
      from[2] + (to[2] - from[2]) * e,
    );
    // fade in/out at the endpoints
    const s = Math.min(1, Math.min(t, 1 - t) * 6);
    mesh.scale.setScalar(Math.max(0.001, s));
  });

  return (
    <mesh ref={ref} raycast={() => null}>
      <sphereGeometry args={[0.07, 10, 8]} />
      <meshBasicMaterial color={hot} toneMapped={false} />
    </mesh>
  );
}

function Node({
  project,
  nodeId,
  label,
  position,
}: {
  project: Project;
  nodeId: string;
  label: string;
  position: [number, number, number];
}) {
  const meshRef = useRef<Mesh>(null);
  const matRef = useRef<MeshPhysicalMaterial>(null);
  const accent = project.theme.accent;

  const onOver = useCallback(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    pointer.hover3d = true;
    gsap.to(mesh.scale, { x: 1.15, y: 1.15, z: 1.15, duration: 0.15, ease: "power2.out" });
    // flare past the bloom threshold — the hovered node becomes a light
    if (matRef.current)
      gsap.to(matRef.current, { emissiveIntensity: 1.9, duration: 0.18, ease: "power2.out" });
    getAudio()?.sfx("ping");
  }, []);

  const onOut = useCallback(() => {
    pointer.hover3d = false;
    const mesh = meshRef.current;
    if (!mesh) return;
    gsap.to(mesh.scale, { x: 1, y: 1, z: 1, duration: 0.2, ease: "power2.out" });
    if (matRef.current)
      gsap.to(matRef.current, { emissiveIntensity: 0.75, duration: 0.25, ease: "power2.out" });
  }, []);

  const onClick = useCallback(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const s = usePortfolio.getState();
    if (s.isWarping) return;
    mesh.getWorldPosition(tmp);
    focus.x = tmp.x;
    focus.y = tmp.y;
    focus.z = tmp.z;
    gsap.to(focus, {
      strength: 1,
      duration: s.reducedMotion ? 0.01 : 0.7,
      ease: "power3.inOut",
    });
    s.selectNode({ worldId: project.id, nodeId });
    getAudio()?.sfx("open");
  }, [project.id, nodeId]);

  return (
    <group position={position}>
      <mesh
        ref={meshRef}
        onPointerOver={onOver}
        onPointerOut={onOut}
        onClick={onClick}
        name={`${project.id}:${nodeId}`}
      >
        <icosahedronGeometry args={[0.5, 1]} />
        <meshPhysicalMaterial
          ref={matRef}
          color="#0a0d16"
          emissive={accent}
          emissiveIntensity={0.75}
          roughness={0.16}
          metalness={0.6}
          clearcoat={1}
          clearcoatRoughness={0.18}
          iridescence={0.9}
          iridescenceIOR={1.35}
          flatShading
        />
      </mesh>
      <mesh scale={1.35} raycast={() => null}>
        <icosahedronGeometry args={[0.5, 1]} />
        <meshBasicMaterial color={accent} wireframe transparent opacity={0.14} />
      </mesh>
      <Html center distanceFactor={26} zIndexRange={[5, 0]}>
        <div className="node-label">{label}</div>
      </Html>
    </group>
  );
}

export default function DiagramGraph({ project }: { project: Project }) {
  const { nodes, edges } = project.diagram;

  const edgePoints = useMemo(() => {
    const byId = new Map(nodes.map((n) => [n.id, n.position]));
    return edges
      .map((e) => {
        const a = byId.get(e.from);
        const b = byId.get(e.to);
        return a && b ? ([a, b] as [typeof a, typeof b]) : null;
      })
      .filter((p): p is [[number, number, number], [number, number, number]] => p !== null);
  }, [nodes, edges]);

  return (
    <group>
      {edgePoints.map((pts, i) => (
        <Line
          key={i}
          points={pts}
          color="#9aa3b8"
          transparent
          opacity={0.42}
          lineWidth={1}
        />
      ))}
      {edgePoints.map((pts, i) => (
        <EdgePulse
          key={`pulse-${i}`}
          from={pts[0]}
          to={pts[1]}
          accent={project.theme.accent}
          offset={(i * 0.37) % 1}
        />
      ))}
      <Bvh firstHitOnly>
        {nodes.map((n) => (
          <Node
            key={n.id}
            project={project}
            nodeId={n.id}
            label={n.label}
            position={n.position}
          />
        ))}
      </Bvh>
    </group>
  );
}
