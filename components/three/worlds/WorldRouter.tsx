"use client";

import { projectById, sectionById } from "@/lib/content";
import { detectEnv } from "@/lib/hooks/env";
import type { Project } from "@/lib/schema/content";
import { usePortfolio } from "@/lib/state/store";
import DiagramGraph from "./DiagramGraph";
import {
  ContactDressing,
  IntroDressing,
  ProjectHero,
  SkillsDressing,
  TimelineDressing,
} from "./Dressings";

/**
 * Scene-graph swap — sections change INSIDE the one persistent canvas
 * (Invariant 1); the canvas itself is never torn down. `key={active}`
 * guarantees the outgoing world unmounts fully, which runs every
 * disposal cleanup, at the peak of the warp (the swap happens while the
 * timeline is at maximum boost, so context re-creation is never visible).
 *
 * Composition: the camera sits at baseZ 50 with a 60° FOV, so anything
 * life-size at the origin is a speck. Desktop frames the hero large in
 * the left half (the card column owns the right) and floats the diagram
 * closer to the lens — descending the zoom axis flies you INTO it.
 * Mobile centers everything under the card stack.
 */

function ProjectWorld({ project, mobile }: { project: Project; mobile: boolean }) {
  return (
    <group>
      <group
        position={mobile ? [0, 3.2, -9] : [-11, 2.2, -9]}
        scale={mobile ? 2 : 3.1}
      >
        <ProjectHero variant={project.theme.hero} accent={project.theme.accent} />
      </group>
      <group
        position={mobile ? [0, -3, 4] : [-2.5, -3, 6]}
        scale={mobile ? 1.25 : 1.7}
      >
        <DiagramGraph project={project} />
      </group>
    </group>
  );
}

export default function WorldRouter() {
  const active = usePortfolio((s) => s.activeSection);
  const section = sectionById.get(active);
  if (!section) return null;

  const { isMobile } = detectEnv();
  const project = section.kind === "project" ? projectById.get(active) : null;

  return (
    <group key={active} position={[0, 0, 0]}>
      {project ? (
        <ProjectWorld project={project} mobile={isMobile} />
      ) : (
        <group
          position={
            section.kind === "intro"
              ? isMobile
                ? [0, 1.8, -8]
                : [-10, 0.5, -2]
              : isMobile
                ? [0, 1.6, -6]
                : [-8.5, 0.5, 0]
          }
          scale={section.kind === "intro" ? (isMobile ? 2.1 : 3.4) : isMobile ? 1.7 : 2.4}
        >
          {section.kind === "intro" ? (
            <IntroDressing />
          ) : section.kind === "skills" ? (
            <SkillsDressing />
          ) : section.kind === "timeline" ? (
            <TimelineDressing />
          ) : (
            <ContactDressing />
          )}
        </group>
      )}
    </group>
  );
}
