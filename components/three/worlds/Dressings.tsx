"use client";

import { Float, Line, Sparkles } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import type { Group, Mesh, MeshBasicMaterial } from "three";
import { AdditiveBlending, CatmullRomCurve3, Color, DoubleSide, Vector3 } from "three";
import { skills, timeline } from "@/lib/content";
import GlowShell from "../effects/GlowShell";
import LensFlare from "../effects/LensFlare";
import RadialRays from "../effects/RadialRays";
import AsteroidBelt from "./AsteroidBelt";
import BlackHole from "./BlackHole";
import HoloVitals from "./HoloVitals";
import Planet from "./Planet";
import PlasmaSun from "./PlasmaSun";
import Prominences from "./Prominences";
import Wormhole from "./Wormhole";
import Portal from "./Portal";
import Terrain from "./Terrain";

/**
 * 3D set pieces per world. All geometry here is declared in JSX, so R3F
 * auto-disposes it when a warp swaps the scene graph (GlowShell disposes
 * itself). Slow ambient motion only — the interactive layer is the
 * diagram + HTML.
 *
 * Material language (post-PostFX): every hero core is an HDR emitter
 * (emissiveIntensity ≈ 2 → crosses the bloom threshold and becomes a
 * light source on screen), wrapped in a fresnel GlowShell corona, with
 * clearcoat + iridescence on the physical surfaces so the Lightformer
 * environment reads as moving reflections. One accent point light per
 * world grounds the palette; Sparkles add drifting dust.
 */

const INK_DIM = "#9aa3b8";
const SPACE = "#0a0d16";

function Spinner({
  children,
  speed = 0.12,
  tilt = 0.35,
}: {
  children: React.ReactNode;
  speed?: number;
  tilt?: number;
}) {
  const ref = useRef<Group>(null);
  useFrame((_, dt) => {
    if (ref.current) ref.current.rotation.y += Math.min(dt, 1 / 30) * speed;
  });
  return (
    <group ref={ref} rotation={[tilt, 0, 0.1]}>
      {children}
    </group>
  );
}

/** Spins its children about local Z — orbital motion for ring systems. */
function OrbitRing({
  children,
  speed,
}: {
  children: React.ReactNode;
  speed: number;
}) {
  const ref = useRef<Group>(null);
  useFrame((_, dt) => {
    if (ref.current) ref.current.rotation.z += Math.min(dt, 1 / 30) * speed;
  });
  return <group ref={ref}>{children}</group>;
}

/** Expanding holo-rings — a beacon/scan pulse radiating outward. */
function PulseRings({
  color,
  max = 3.2,
  period = 2.8,
  count = 3,
  rotation = [-Math.PI / 2, 0, 0] as [number, number, number],
  position = [0, 0, 0] as [number, number, number],
}: {
  color: string;
  max?: number;
  period?: number;
  count?: number;
  rotation?: [number, number, number];
  position?: [number, number, number];
}) {
  const meshes = useRef<(Mesh | null)[]>([]);
  const mats = useRef<(MeshBasicMaterial | null)[]>([]);

  useFrame(({ clock }) => {
    for (let i = 0; i < count; i++) {
      const mesh = meshes.current[i];
      const mat = mats.current[i];
      if (!mesh || !mat) continue;
      const t = (clock.elapsedTime / period + i / count) % 1;
      mesh.scale.setScalar(0.35 + t * max);
      mat.opacity = (1 - t) * 0.5;
    }
  });

  return (
    <group rotation={rotation} position={position}>
      {Array.from({ length: count }).map((_, i) => (
        <mesh
          key={i}
          ref={(el) => {
            meshes.current[i] = el;
          }}
          raycast={() => null}
        >
          <torusGeometry args={[1, 0.02, 8, 64]} />
          <meshBasicMaterial
            ref={(el) => {
              mats.current[i] = el;
            }}
            color={color}
            transparent
            opacity={0}
            blending={AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
      ))}
    </group>
  );
}

/* -------------------------- project heroes ------------------------- */

export function SunHero({ accent }: { accent: string }) {
  return (
    <Spinner speed={0.18}>
      <Float speed={1.6} rotationIntensity={0.25} floatIntensity={0.5}>
        <pointLight color={accent} intensity={300} distance={90} decay={2} />
        <PlasmaSun radius={2.4} accent={accent} />
        <Prominences radius={2.4} accent={accent} />
        <GlowShell radius={2.4} scale={1.3} color={accent} intensity={1.6} />
        <LensFlare color={accent} scale={11} intensity={1.1} />
        <RadialRays color={accent} scale={26} gain={1} />
        <AsteroidBelt radius={5.4} count={130} accent={accent} seed={3} />
        <mesh rotation={[Math.PI / 2.15, 0, 0]}>
          <torusGeometry args={[3.6, 0.045, 8, 96]} />
          <meshPhysicalMaterial
            color={SPACE}
            emissive={accent}
            emissiveIntensity={1.3}
            metalness={0.95}
            roughness={0.2}
            clearcoat={1}
          />
        </mesh>
        <mesh rotation={[Math.PI / 1.8, 0.4, 0]}>
          <torusGeometry args={[4.4, 0.02, 8, 96]} />
          <meshBasicMaterial color={INK_DIM} transparent opacity={0.25} />
        </mesh>
        <Sparkles
          count={110}
          scale={[9, 5, 9]}
          size={2.2}
          speed={0.32}
          opacity={0.55}
          color={accent}
        />
      </Float>
    </Spinner>
  );
}

export function RoverHero({ accent }: { accent: string }) {
  const scan = useRef<Group>(null);
  useFrame((_, dt) => {
    if (scan.current) scan.current.rotation.y += Math.min(dt, 1 / 30) * 0.9;
  });
  return (
    <Spinner speed={0.1} tilt={0.2}>
      <Float speed={1.2} rotationIntensity={0.15} floatIntensity={0.4}>
        <pointLight color={accent} intensity={140} distance={70} decay={2} />

        {/* hovering sentinel chassis — smooth capsule hull + gimbal ring */}
        <group position={[0, 0.3, 0]}>
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <capsuleGeometry args={[0.55, 1.7, 8, 28]} />
            <meshPhysicalMaterial
              color={SPACE}
              emissive={accent}
              emissiveIntensity={0.35}
              roughness={0.16}
              metalness={0.75}
              clearcoat={1}
              clearcoatRoughness={0.1}
              iridescence={0.7}
              iridescenceIOR={1.3}
            />
          </mesh>
          <mesh rotation={[0, Math.PI / 2, 0]}>
            <torusGeometry args={[0.85, 0.05, 12, 64]} />
            <meshPhysicalMaterial
              color={SPACE}
              emissive={accent}
              emissiveIntensity={1.4}
              roughness={0.2}
              metalness={0.8}
              clearcoat={1}
            />
          </mesh>

          {/* hover thrusters */}
          {[-1.15, 1.15].flatMap((x) =>
            [-0.65, 0.65].map((z) => (
              <mesh
                key={`${x}:${z}`}
                position={[x, -0.42, z]}
                rotation={[-Math.PI / 2, 0, 0]}
              >
                <circleGeometry args={[0.16, 20]} />
                <meshBasicMaterial
                  color={accent}
                  transparent
                  opacity={0.9}
                  blending={AdditiveBlending}
                  depthWrite={false}
                />
              </mesh>
            )),
          )}

          {/* sensor mast: plasma eye + sweeping volumetric scan fan */}
          <group position={[0, 0.95, -0.3]}>
            <mesh position={[0, -0.2, 0]}>
              <cylinderGeometry args={[0.05, 0.07, 0.55, 10]} />
              <meshPhysicalMaterial color="#141a2a" metalness={0.8} roughness={0.3} />
            </mesh>
            <group ref={scan} position={[0, 0.25, 0]}>
              <PlasmaSun radius={0.3} accent={accent} />
              <mesh position={[0, -1.7, 0.7]} rotation={[0.4, 0, 0]}>
                <coneGeometry args={[1.5, 3.8, 24, 1, true]} />
                <meshBasicMaterial
                  color={accent}
                  transparent
                  opacity={0.07}
                  blending={AdditiveBlending}
                  depthWrite={false}
                  side={DoubleSide}
                />
              </mesh>
            </group>
            <GlowShell
              radius={0.3}
              scale={1.6}
              color={accent}
              intensity={1.2}
              position={[0, 0.25, 0]}
            />
            <LensFlare
              color={accent}
              scale={3.2}
              intensity={0.8}
              position={[0, 0.25, 0]}
            />
          </group>
        </group>

        {/* floating patient-vitals hologram — the heartbeat it guards */}
        <HoloVitals
          accent={accent}
          position={[2.5, 0.9, 0.5]}
          rotation={[0, -0.5, 0.03]}
        />

        {/* ground scan pulses */}
        <PulseRings color={accent} position={[0, -1.3, 0]} />
        <mesh position={[0, -1.32, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[3.4, 3.44, 72]} />
          <meshBasicMaterial color={accent} transparent opacity={0.25} />
        </mesh>

        <Sparkles
          count={80}
          scale={[8, 4, 8]}
          size={1.8}
          speed={0.25}
          opacity={0.45}
          color={accent}
        />
      </Float>
    </Spinner>
  );
}

export function ArchHero({ accent }: { accent: string }) {
  return (
    <Spinner speed={0.14} tilt={0.12}>
      <Float speed={1.4} rotationIntensity={0.2} floatIntensity={0.45}>
        <pointLight color={accent} intensity={180} distance={80} decay={2} />
        <AsteroidBelt radius={5} count={90} accent={accent} seed={11} tilt={0.2} />

        {/* the gate — full ring, camera-facing, vortex burning inside */}
        <mesh>
          <torusGeometry args={[2.6, 0.16, 16, 96]} />
          <meshPhysicalMaterial
            color={SPACE}
            emissive={accent}
            emissiveIntensity={0.9}
            roughness={0.22}
            metalness={0.7}
            clearcoat={1}
            clearcoatRoughness={0.15}
            iridescence={1}
            iridescenceIOR={1.4}
          />
        </mesh>
        <mesh>
          <torusGeometry args={[2.3, 0.045, 12, 96]} />
          <meshPhysicalMaterial
            color={SPACE}
            emissive={accent}
            emissiveIntensity={1.8}
            metalness={0.6}
            roughness={0.2}
            clearcoat={1}
          />
        </mesh>
        <Portal radius={2.24} accent={accent} />
        <LensFlare color={accent} scale={7} intensity={0.9} />
        <RadialRays color={accent} scale={15} gain={0.8} />

        {/* pylons grounding the gate */}
        {[-2.75, 2.75].map((x) => (
          <mesh key={x} position={[x, -1.9, 0]}>
            <boxGeometry args={[0.3, 2.6, 0.3]} />
            <meshPhysicalMaterial
              color={SPACE}
              emissive={accent}
              emissiveIntensity={0.5}
              roughness={0.25}
              metalness={0.7}
              clearcoat={1}
            />
          </mesh>
        ))}
        <mesh position={[0, -3.15, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <ringGeometry args={[3.3, 3.36, 72]} />
          <meshBasicMaterial color={accent} transparent opacity={0.35} />
        </mesh>
        <PulseRings color={accent} position={[0, -3.1, 0]} max={2.6} />
        <Sparkles
          count={80}
          scale={[8, 5, 8]}
          size={2}
          speed={0.3}
          opacity={0.5}
          color={accent}
        />
      </Float>
    </Spinner>
  );
}

const FIELD_BEACONS: [number, number][] = [
  [-2.7, -1.2],
  [0.2, 1],
  [2.8, -0.5],
];

export function FieldHero({ accent }: { accent: string }) {
  return (
    <Spinner speed={0.08} tilt={0.5}>
      <Float speed={1.1} rotationIntensity={0.12} floatIntensity={0.35}>
        <pointLight
          color={accent}
          intensity={120}
          distance={70}
          decay={2}
          position={[0, 1.5, 0]}
        />

        {/* living ground — fbm waves roll through the wireframe */}
        <Terrain accent={accent} />

        {/* beacons: HDR heads + light pillars reaching for orbit */}
        {FIELD_BEACONS.map(([x, z], i) => (
          <group key={i} position={[x, -1.2, z]}>
            <mesh position={[0, 0.55, 0]}>
              <cylinderGeometry args={[0.03, 0.06, 1.1, 8]} />
              <meshPhysicalMaterial color="#141a2a" metalness={0.8} roughness={0.35} />
            </mesh>
            <mesh position={[0, 1.15, 0]}>
              <sphereGeometry args={[0.13, 12, 10]} />
              <meshPhysicalMaterial
                color={SPACE}
                emissive={accent}
                emissiveIntensity={2.2}
                roughness={0.25}
                clearcoat={1}
              />
            </mesh>
            <GlowShell
              radius={0.13}
              scale={1.9}
              color={accent}
              intensity={1.1}
              position={[0, 1.15, 0]}
            />
            <mesh position={[0, 4.4, 0]}>
              <cylinderGeometry args={[0.05, 0.1, 6.5, 10, 1, true]} />
              <meshBasicMaterial
                color={accent}
                transparent
                opacity={0.16}
                blending={AdditiveBlending}
                depthWrite={false}
                side={DoubleSide}
              />
            </mesh>
          </group>
        ))}

        <PulseRings color={accent} position={[0, -1.15, 0]} max={3} period={3.4} />
        <Sparkles
          count={110}
          scale={[9, 4, 7]}
          size={1.8}
          speed={0.28}
          opacity={0.5}
          color={accent}
        />
      </Float>
    </Spinner>
  );
}

export function ProjectHero({
  variant,
  accent,
}: {
  variant: "sun" | "rover" | "arch" | "field";
  accent: string;
}) {
  switch (variant) {
    case "sun":
      return <SunHero accent={accent} />;
    case "rover":
      return <RoverHero accent={accent} />;
    case "arch":
      return <ArchHero accent={accent} />;
    case "field":
      return <FieldHero accent={accent} />;
  }
}

/* ----------------------- non-project worlds ------------------------ */

export function IntroDressing() {
  /* a doomed star spiraling the horizon, shedding light as it goes */
  const star = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (!star.current) return;
    const t = clock.elapsedTime * 0.5;
    star.current.position.set(Math.cos(t) * 3.4, Math.sin(t * 0.9) * 0.3, Math.sin(t) * 3.4);
  });
  return (
    <Spinner speed={0.05} tilt={0.26}>
      <Float speed={1.1} rotationIntensity={0.1} floatIntensity={0.3}>
        <pointLight color="#ffb27a" intensity={90} distance={60} decay={2} />
        <BlackHole accent="#39ff8b" />
        <group ref={star}>
          <mesh>
            <sphereGeometry args={[0.2, 16, 12]} />
            <meshPhysicalMaterial
              color={SPACE}
              emissive="#fff6e0"
              emissiveIntensity={2.6}
              roughness={0.3}
              clearcoat={1}
            />
          </mesh>
          <GlowShell radius={0.2} scale={1.8} color="#ffdcae" intensity={1.2} />
        </group>
        <AsteroidBelt
          radius={5.8}
          count={70}
          accent="#39ff8b"
          seed={5}
          tilt={0.24}
          speed={0.03}
        />
        <Sparkles
          count={140}
          scale={[13, 5, 13]}
          size={2}
          speed={0.25}
          opacity={0.5}
          color="#7ab8ff"
        />
      </Float>
    </Spinner>
  );
}

export function SkillsDressing() {
  const rings = [...new Set(skills.map((s) => s.ring))].sort();
  return (
    <Spinner speed={0.16} tilt={0.85}>
      <Float speed={1.2} rotationIntensity={0.15} floatIntensity={0.4}>
        <pointLight color="#39ff8b" intensity={120} distance={70} decay={2} />
        <PlasmaSun radius={0.6} accent="#2ecf74" />
        <GlowShell radius={0.6} scale={1.6} color="#39ff8b" intensity={1.3} />
        {rings.map((ring, i) => (
          <group key={ring} rotation={[i * 0.22, i * 0.5, i * 0.12]}>
            <OrbitRing speed={(i % 2 ? -1 : 1) * (0.16 - ring * 0.014)}>
              <mesh>
                <torusGeometry args={[1.4 + ring * 0.85, 0.014, 8, 96]} />
                <meshBasicMaterial
                  color={i % 2 ? "#7ab8ff" : "#9aa3b8"}
                  transparent
                  opacity={0.4}
                />
              </mesh>
              {skills
                .filter((s) => s.ring === ring)
                .map((s, j, arr) => {
                  const a = (j / arr.length) * Math.PI * 2;
                  const r = 1.4 + ring * 0.85;
                  return (
                    <mesh
                      key={s.id}
                      position={[Math.cos(a) * r, Math.sin(a) * r, 0]}
                    >
                      <sphereGeometry args={[0.06 + s.proficiency * 0.09, 12, 10]} />
                      <meshPhysicalMaterial
                        color={SPACE}
                        emissive="#39ff8b"
                        emissiveIntensity={0.5 + s.proficiency * 1.4}
                        roughness={0.2}
                        metalness={0.5}
                        clearcoat={1}
                        iridescence={0.7}
                        iridescenceIOR={1.3}
                      />
                    </mesh>
                  );
                })}
            </OrbitRing>
          </group>
        ))}
        <Sparkles
          count={80}
          scale={[11, 8, 9]}
          size={1.8}
          speed={0.25}
          opacity={0.45}
          color="#39ff8b"
        />
      </Float>
    </Spinner>
  );
}

const GEM_COLORS = ["#39ff8b", "#7ab8ff", "#ffb27a", "#9db8ff", "#39ff8b"];

export function TimelineDressing() {
  const stops = timeline.length;

  /* the voyage route — a lazy S through space */
  const { curve, points } = useMemo(() => {
    const curve = new CatmullRomCurve3([
      new Vector3(-5.2, -0.5, -0.6),
      new Vector3(-2.6, 0.6, 0.8),
      new Vector3(0, -0.2, -0.5),
      new Vector3(2.6, 0.75, 0.6),
      new Vector3(5.2, 0.05, -0.4),
    ]);
    return { curve, points: curve.getPoints(90) };
  }, []);

  /* the ship — a comet tracing the route, forever en route */
  const comet = useRef<Group>(null);
  const cometHot = useMemo(() => new Color("#eaf6ff").multiplyScalar(2.2), []);
  useFrame(({ clock }) => {
    if (!comet.current) return;
    const t = (clock.elapsedTime * 0.05) % 1;
    comet.current.position.copy(curve.getPointAt(t));
  });

  return (
    <Spinner speed={0.05} tilt={0.12}>
      <Float speed={1} rotationIntensity={0.1} floatIntensity={0.3}>
        <pointLight color="#7ab8ff" intensity={110} distance={60} decay={2} />

        <Line
          points={points}
          color="#7ab8ff"
          transparent
          opacity={0.45}
          lineWidth={1.5}
        />

        {/* the route runs FROM a wormhole TO a living homeworld */}
        <group position={[-5.2, -0.5, -0.6]}>
          <Wormhole />
        </group>
        <group position={[5.9, 0.1, -0.4]}>
          <Planet radius={0.85} />
        </group>

        {/* one waypoint gem per real career stop (timeline.json) */}
        {Array.from({ length: stops }).map((_, i) => {
          const p = curve.getPointAt(stops === 1 ? 0.5 : i / (stops - 1));
          const c = GEM_COLORS[i % GEM_COLORS.length];
          return (
            <group key={i} position={[p.x, p.y, p.z]}>
              <mesh>
                <octahedronGeometry args={[0.45, 0]} />
                <meshPhysicalMaterial
                  color={SPACE}
                  emissive={c}
                  emissiveIntensity={1.9}
                  roughness={0.18}
                  metalness={0.6}
                  clearcoat={1}
                  clearcoatRoughness={0.15}
                  iridescence={0.8}
                  iridescenceIOR={1.35}
                  flatShading
                />
              </mesh>
              <GlowShell radius={0.45} scale={1.5} color={c} intensity={0.9} />
            </group>
          );
        })}

        <group ref={comet}>
          <mesh>
            <sphereGeometry args={[0.14, 12, 10]} />
            <meshBasicMaterial color={cometHot} toneMapped={false} />
          </mesh>
          <GlowShell radius={0.14} scale={2.2} color="#eaf6ff" intensity={1.4} />
        </group>

        <Sparkles
          count={80}
          scale={[12, 4, 6]}
          size={1.6}
          speed={0.22}
          opacity={0.4}
          color="#7ab8ff"
        />
      </Float>
    </Spinner>
  );
}

export function ContactDressing() {
  const core = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (!core.current) return;
    const p = 1 + Math.sin(clock.elapsedTime * 2.1) * 0.08;
    core.current.scale.setScalar(p);
  });
  return (
    <Spinner speed={0.2} tilt={0.4}>
      <Float speed={1.5} rotationIntensity={0.2} floatIntensity={0.5}>
        <pointLight color="#39ff8b" intensity={170} distance={80} decay={2} />
        <group ref={core}>
          <PlasmaSun radius={1.1} accent="#2ecf74" />
          <GlowShell radius={1.1} scale={1.35} color="#39ff8b" intensity={1.3} />
        </group>
        <LensFlare color="#39ff8b" scale={7.5} intensity={1} />
        <RadialRays color="#39ff8b" scale={17} gain={0.85} />

        {/* the broadcast: a beam punching through the void + signal pulses */}
        <mesh>
          <cylinderGeometry args={[0.05, 0.05, 26, 10, 1, true]} />
          <meshBasicMaterial
            color="#39ff8b"
            transparent
            opacity={0.2}
            blending={AdditiveBlending}
            depthWrite={false}
            side={DoubleSide}
          />
        </mesh>
        <PulseRings color="#39ff8b" max={3.4} period={2.4} />

        {[1.9, 2.6, 3.3].map((r, i) => (
          <mesh key={r} rotation={[Math.PI / 2 + i * 0.3, i * 0.4, 0]}>
            <torusGeometry args={[r, 0.014, 8, 80]} />
            <meshBasicMaterial
              color={i === 1 ? "#39ff8b" : INK_DIM}
              transparent
              opacity={0.45 - i * 0.1}
            />
          </mesh>
        ))}
        <Sparkles
          count={90}
          scale={[9, 6, 9]}
          size={2}
          speed={0.35}
          opacity={0.5}
          color="#39ff8b"
        />
      </Float>
    </Spinner>
  );
}
