"use client";

import { useEffect, useRef } from "react";
import { springStep } from "@/lib/motion/springs";
import { pointer } from "@/lib/state/signals";

/**
 * The gravity-lens cursor (PRD 4.5). A crisp dot rides the OS pointer;
 * the ring chases it on the SAME spring constants as the camera zoom —
 * the whole interface feels like one connected physical system. The ring
 * grows over anything interactive (DOM or 3D node via pointer.hover3d).
 *
 * Fine pointers only; on touch devices this renders nothing and the OS
 * cursor is never hidden. This component is also the single WRITER of
 * the pointer signal consumed by the parallax rig + lensing shader.
 */
export default function Cursor() {
  const dotRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!window.matchMedia("(pointer: fine)").matches) return;
    document.body.classList.add("custom-cursor");

    const dot = dotRef.current;
    const ring = ringRef.current;
    if (dot) dot.style.opacity = "0";
    if (ring) ring.style.opacity = "0";

    let tx = window.innerWidth / 2;
    let ty = window.innerHeight / 2;
    let rx = tx;
    let ry = ty;
    let vx = 0;
    let vy = 0;
    let domHover = false;
    let visible = false;

    const onMove = (e: PointerEvent) => {
      tx = e.clientX;
      ty = e.clientY;
      visible = true;
      pointer.active = true;
      pointer.nx = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.ny = -((e.clientY / window.innerHeight) * 2 - 1);
      pointer.u = e.clientX / window.innerWidth;
      pointer.v = 1 - e.clientY / window.innerHeight;
      const el = e.target as Element | null;
      domHover = !!el?.closest?.(
        "button, a, input, textarea, select, [data-interactive]",
      );
    };
    const onLeave = () => {
      visible = false;
    };

    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 1 / 30);
      last = now;
      [rx, vx] = springStep(rx, vx, tx, dt);
      [ry, vy] = springStep(ry, vy, ty, dt);
      if (dot) {
        dot.style.transform = `translate3d(${tx}px, ${ty}px, 0)`;
        dot.style.opacity = visible ? "1" : "0";
      }
      if (ring) {
        ring.style.transform = `translate3d(${rx}px, ${ry}px, 0)`;
        ring.style.opacity = visible ? "1" : "0";
        ring.classList.toggle("is-hover", domHover || pointer.hover3d);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      document.body.classList.remove("custom-cursor");
    };
  }, []);

  return (
    <>
      <div ref={dotRef} className="cursor-dot" aria-hidden="true" />
      <div ref={ringRef} className="cursor-ring" aria-hidden="true" />
    </>
  );
}
