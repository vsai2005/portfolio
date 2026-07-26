"use client";

import { useEffect } from "react";
import { starfield } from "@/lib/content";
import { nudgeOrbit, pointer } from "@/lib/state/signals";
import { usePortfolio } from "@/lib/state/store";

/**
 * Unified navigation input (ARCH 5.2, revised).
 *
 * Depth — the document itself scrolls: the browser's real scrollbar,
 * wheel, trackpad and one-finger flicks all work natively. Scroll
 * progress (0–1) becomes the `zoomTarget` the camera spring chases,
 * so scrolling down IS the descent. Keyboard +/-, [ ] and 0 scroll
 * the window so every input path stays on the one signal.
 *
 * Perspective — free-look orbit:
 *   · touch: two-finger drag pans the view (grab-the-sky metaphor);
 *     two-finger pinch descends/ascends (scrolls the page)
 *   · trackpad: horizontal two-finger swipe yaws the view; hold Shift
 *     for full two-axis look; pinch (ctrl+wheel) descends/ascends
 *   · mouse: press-and-drag on open space (the canvas) pans the view
 * CameraRig spring-integrates orbit intent; warpTo() resets it.
 */

const TOUCH_ORBIT_GAIN = 0.0042;
const MOUSE_ORBIT_GAIN = 0.003;
const WHEEL_ORBIT_GAIN = 0.0022;
const PINCH_SCROLL_GAIN = 2.2;
const TRACKPAD_PINCH_GAIN = 3;

const maxScroll = () =>
  Math.max(1, document.documentElement.scrollHeight - window.innerHeight);

export function useZoomControl(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    const store = usePortfolio;

    /* ---- depth: native scroll → zoomTarget ---- */
    const sync = () => {
      const s = store.getState();
      if (s.isWarping) return; // gated by isWarping (Invariant 6)
      s.setZoomTarget(window.scrollY / maxScroll());
    };

    /* ---- perspective: laptop trackpad (wheel-event gestures) ---- */
    const onWheel = (e: WheelEvent) => {
      const s = store.getState();
      if (s.terminalOpen) return;
      // let regions with their own scrollbars (nav strip…) scroll natively
      if (e.target instanceof Element && e.target.closest("[data-scroll]"))
        return;
      const k = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 120 : 1;
      const dx = e.deltaX * k;
      const dy = e.deltaY * k;
      // trackpad pinch arrives as ctrl+wheel → dive deeper / pull back
      if (e.ctrlKey) {
        e.preventDefault();
        window.scrollBy({ top: -dy * TRACKPAD_PINCH_GAIN });
        return;
      }
      // shift + two-finger swipe → full two-axis look
      if (e.shiftKey) {
        e.preventDefault();
        nudgeOrbit(-dx * WHEEL_ORBIT_GAIN, -dy * WHEEL_ORBIT_GAIN);
        return;
      }
      // predominantly-horizontal two-finger swipe → yaw the view;
      // vertical swipes fall through to native scroll (the descent)
      if (Math.abs(dx) > Math.abs(dy) * 1.2 && Math.abs(dx) > 2) {
        e.preventDefault();
        nudgeOrbit(-dx * WHEEL_ORBIT_GAIN, 0);
      }
    };

    /* ---- perspective: two-finger drag / pinch ---- */
    let twoFinger = false;
    let lastCX = 0;
    let lastCY = 0;
    let lastDist = 0;

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        const [a, b] = [e.touches[0], e.touches[1]];
        twoFinger = true;
        lastCX = (a.clientX + b.clientX) / 2;
        lastCY = (a.clientY + b.clientY) / 2;
        lastDist = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 2 && twoFinger) {
        if (store.getState().terminalOpen) return;
        e.preventDefault(); // own the gesture: no page pinch-zoom/scroll
        const [a, b] = [e.touches[0], e.touches[1]];
        const cx = (a.clientX + b.clientX) / 2;
        const cy = (a.clientY + b.clientY) / 2;
        const dist = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
        // drag the sky: centroid movement → look around
        nudgeOrbit(
          (cx - lastCX) * TOUCH_ORBIT_GAIN,
          (cy - lastCY) * TOUCH_ORBIT_GAIN,
        );
        // pinch out = dive deeper (scroll down), pinch in = pull back
        if (lastDist > 0)
          window.scrollBy({ top: (dist - lastDist) * PINCH_SCROLL_GAIN });
        lastCX = cx;
        lastCY = cy;
        lastDist = dist;
        return;
      }
      if (e.touches.length === 1) {
        // parallax signal only — passive w.r.t. native scrolling
        const t = e.touches[0];
        pointer.nx = (t.clientX / window.innerWidth) * 2 - 1;
        pointer.ny = -((t.clientY / window.innerHeight) * 2 - 1);
        pointer.u = t.clientX / window.innerWidth;
        pointer.v = 1 - t.clientY / window.innerHeight;
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (e.touches.length < 2) twoFinger = false;
    };

    /* iOS Safari's proprietary pinch events must yield to our gesture */
    const onGesture = (e: Event) => {
      if (!store.getState().terminalOpen) e.preventDefault();
    };

    /* ---- perspective: desktop drag on open space ---- */
    let mouseLook = false;
    let lastMX = 0;
    let lastMY = 0;

    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      if (!(e.target instanceof HTMLCanvasElement)) return; // open space only
      mouseLook = true;
      lastMX = e.clientX;
      lastMY = e.clientY;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!mouseLook) return;
      nudgeOrbit(
        (e.clientX - lastMX) * MOUSE_ORBIT_GAIN,
        (e.clientY - lastMY) * MOUSE_ORBIT_GAIN,
      );
      lastMX = e.clientX;
      lastMY = e.clientY;
    };
    const onPointerUp = () => {
      mouseLook = false;
    };

    /* ---- keyboard depth ---- */
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" || target.tagName === "TEXTAREA")
      )
        return;
      const step = starfield.zoom.keyboardStep * maxScroll();
      if (e.key === "+" || e.key === "=" || e.key === "]")
        window.scrollBy({ top: step, behavior: "smooth" });
      else if (e.key === "-" || e.key === "[")
        window.scrollBy({ top: -step, behavior: "smooth" });
      else if (e.key === "0") window.scrollTo({ top: 0, behavior: "smooth" });
    };

    sync();
    window.addEventListener("scroll", sync, { passive: true });
    window.addEventListener("resize", sync);
    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: false });
    window.addEventListener("touchend", onTouchEnd, { passive: true });
    window.addEventListener("gesturestart", onGesture);
    window.addEventListener("gesturechange", onGesture);
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("scroll", sync);
      window.removeEventListener("resize", sync);
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("gesturestart", onGesture);
      window.removeEventListener("gesturechange", onGesture);
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("keydown", onKey);
    };
  }, [enabled]);
}
