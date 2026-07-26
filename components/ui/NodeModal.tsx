"use client";

import gsap from "gsap";
import { getAudio } from "@/lib/audio/AudioEngine";
import { projectById } from "@/lib/content";
import { focus } from "@/lib/state/signals";
import { usePortfolio } from "@/lib/state/store";

/**
 * The node detail panel (PRD 4.8). Opens when DiagramGraph flies the
 * camera to a node; closing tweens `focus.strength` back to 0 so the
 * rig glides home — the modal never touches the camera directly.
 */
export function closeNode() {
  const s = usePortfolio.getState();
  if (!s.selectedNode) return;
  gsap.to(focus, {
    strength: 0,
    duration: s.reducedMotion ? 0.01 : 0.6,
    ease: "power3.inOut",
  });
  s.selectNode(null);
  getAudio()?.sfx("close");
}

export default function NodeModal() {
  const sel = usePortfolio((s) => s.selectedNode);
  if (!sel) return null;

  const project = projectById.get(sel.worldId);
  const node = project?.diagram.nodes.find((n) => n.id === sel.nodeId);
  if (!project || !node) return null;

  return (
    <aside
      className="node-modal glass fixed left-4 md:left-8 top-1/2 -translate-y-1/2 z-40 w-[min(360px,calc(100vw-32px))] p-6"
      role="dialog"
      aria-modal="false"
      aria-label={`${node.label} details`}
    >
      <p className="eyebrow" style={{ color: project.theme.accent }}>
        {project.title}
      </p>
      <h2 className="font-display text-xl font-semibold mt-2">{node.label}</h2>
      <p className="text-ink-dim text-sm leading-relaxed mt-3">{node.detail}</p>
      <button type="button" className="btn btn-ghost mt-5" onClick={closeNode}>
        ← Pull back
      </button>
    </aside>
  );
}
