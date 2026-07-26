"use client";

import dynamic from "next/dynamic";
import { useEffect } from "react";
import { initAudio, getAudio } from "@/lib/audio/AudioEngine";
import { sectionIds } from "@/lib/content";
import { detectEnv } from "@/lib/hooks/env";
import { useZoomControl } from "@/lib/hooks/useZoomControl";
import { playOpening, warpTo } from "@/lib/motion/warp";
import { usePortfolio } from "@/lib/state/store";
import Copilot from "./ui/Copilot";
import Cursor from "./ui/Cursor";
import NodeModal, { closeNode } from "./ui/NodeModal";
import Overlay from "./ui/Overlay";
import RecruiterView from "./ui/RecruiterView";
import Terminal from "./ui/Terminal";

/**
 * The client shell that assembles all three layers:
 *   A — application state (already alive via the store module)
 *   B — the persistent canvas (dynamic import, client-only WebGL)
 *   C — the HTML overlay, modal, terminal, cursor
 * plus boot concerns: environment detection, gesture-gated audio init,
 * unified zoom input, and global keyboard shortcuts (1–8 warp, m mute,
 * Esc closes the node modal).
 */

const SceneRoot = dynamic(() => import("./three/SceneRoot"), { ssr: false });

export default function Experience() {
  useZoomControl(true);

  /* environment detection → store (once, at boot), then the opening shot */
  useEffect(() => {
    usePortfolio.getState().setEnvironment(detectEnv());
    usePortfolio.getState().setWebgpu(false); // GLSL/WebGL2 path (see README)
    playOpening();
  }, []);

  /* audio: initialize on the first user gesture (autoplay policy) */
  useEffect(() => {
    const boot = () => {
      const engine = initAudio();
      engine.crossfadeBed(usePortfolio.getState().activeSection);
    };
    const opts = { once: true, passive: true } as const;
    window.addEventListener("pointerdown", boot, opts);
    window.addEventListener("keydown", boot, opts);
    window.addEventListener("touchstart", boot, opts);
    return () => {
      window.removeEventListener("pointerdown", boot);
      window.removeEventListener("keydown", boot);
      window.removeEventListener("touchstart", boot);
    };
  }, []);

  /* global shortcuts */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA")) {
        if (e.key === "Escape") (el as HTMLInputElement).blur();
        return;
      }
      if (e.key === "Escape") {
        const s = usePortfolio.getState();
        if (s.photoMode) {
          s.setPhotoMode(false);
          return;
        }
        if (s.selectedNode) closeNode();
        return;
      }
      if (e.key === "m" || e.key === "M") {
        const engine = initAudio();
        engine.setMuted(!usePortfolio.getState().isMuted);
        return;
      }
      if (e.key === "p" || e.key === "P") {
        const s = usePortfolio.getState();
        if (!s.terminalOpen) s.setPhotoMode(!s.photoMode);
        return;
      }
      const n = Number.parseInt(e.key, 10);
      if (n >= 1 && n <= sectionIds.length) {
        warpTo(sectionIds[n - 1]);
        getAudio(); // no-op if not yet initialized; warp sfx guards itself
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  /* photo mode: body class hides chrome; a click saves the frame */
  useEffect(() => {
    const unsub = usePortfolio.subscribe((s, prev) => {
      if (s.photoMode !== prev.photoMode)
        document.body.classList.toggle("photo-mode", s.photoMode);
    });
    const onClick = () => {
      if (!usePortfolio.getState().photoMode) return;
      const cv = document.querySelector("canvas");
      cv?.toBlob((blob) => {
        if (!blob) return;
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "srv-universe.png";
        a.click();
        URL.revokeObjectURL(a.href);
      }, "image/png");
    };
    window.addEventListener("click", onClick);
    return () => {
      unsub();
      window.removeEventListener("click", onClick);
      document.body.classList.remove("photo-mode");
    };
  }, []);

  return (
    <>
      <SceneRoot />
      <Overlay />
      <NodeModal />
      <Copilot />
      <RecruiterView />
      <Terminal />
      <Cursor />
    </>
  );
}
