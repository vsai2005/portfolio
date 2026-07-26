"use client";

import { useEffect, useRef, useState } from "react";
import { sectionById, sectionIds, site, starfield } from "@/lib/content";
import { zoomSpring } from "@/lib/state/signals";
import { usePortfolio } from "@/lib/state/store";

/**
 * Cockpit HUD. The depth gauge follows zoomProgress via rAF + direct
 * style writes — continuous values never trigger React renders
 * (Invariant 5). Discrete state (section label) is a normal subscription.
 */

/**
 * Decrypt/scramble text reveal — glyphs resolve left-to-right whenever
 * the label changes. Direct textContent writes; no re-renders per tick.
 */
const SCRAMBLE_CHARS = "▓▒░<>/\\|=+*#10";

function ScrambleLabel({ text }: { text: string }) {
  const ref = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (usePortfolio.getState().reducedMotion) {
      el.textContent = text;
      return;
    }
    let frame = 0;
    const total = 14;
    const id = window.setInterval(() => {
      frame++;
      const reveal = Math.floor((frame / total) * text.length);
      el.textContent = text
        .split("")
        .map((ch, i) =>
          i < reveal || ch === " "
            ? ch
            : SCRAMBLE_CHARS[Math.floor(Math.random() * SCRAMBLE_CHARS.length)],
        )
        .join("");
      if (frame >= total) {
        el.textContent = text;
        window.clearInterval(id);
      }
    }, 30);
    return () => window.clearInterval(id);
  }, [text]);

  return (
    <p
      ref={ref}
      className="font-display font-semibold text-lg leading-tight mt-0.5"
    >
      {text}
    </p>
  );
}

/**
 * Live flight telemetry — depth, velocity, sector, system state. Direct
 * textContent writes from rAF; reads the zoom spring transiently
 * (Invariant 5). The line only repaints when the rounded values change.
 */
function Telemetry() {
  const ref = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    let raf = 0;
    let last = "";
    const total = String(sectionIds.length).padStart(2, "0");
    const tick = () => {
      const s = usePortfolio.getState();
      const depth = String(Math.round(s.zoomProgress * 100)).padStart(3, "0");
      const vel = zoomSpring.velocity;
      const velStr = (vel < 0 ? "-" : "+") + Math.abs(vel).toFixed(2);
      const idx = String(sectionIds.indexOf(s.activeSection) + 1).padStart(2, "0");
      const text = `DPT ${depth} · VEL ${velStr} · SEC ${idx}/${total} · SYS ${
        s.isWarping ? "WARP" : "NOMINAL"
      }`;
      if (text !== last && ref.current) {
        ref.current.textContent = text;
        last = text;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  return <p ref={ref} className="telemetry mt-1.5" />;
}

/** Exploration tracker — nudges visitors to see every world (localStorage). */
function VoyageLog() {
  const active = usePortfolio((s) => s.activeSection);
  const [count, setCount] = useState(0);

  useEffect(() => {
    try {
      const key = "srv-visited";
      const visited = new Set<string>(
        JSON.parse(window.localStorage.getItem(key) ?? "[]"),
      );
      visited.add(active);
      window.localStorage.setItem(key, JSON.stringify([...visited]));
      setCount([...visited].filter((id) => sectionIds.includes(id)).length);
    } catch {
      /* storage unavailable (private mode) — chip stays quiet */
    }
  }, [active]);

  if (count === 0) return null;
  return (
    <p className="telemetry mt-0.5">
      {count === sectionIds.length
        ? "VOYAGE COMPLETE ★"
        : `VOYAGE ${count}/${sectionIds.length} WORLDS`}
    </p>
  );
}

function DepthGauge() {
  const fillRef = useRef<HTMLDivElement>(null);
  const pctRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    let raf = 0;
    let last = -1;
    const tick = () => {
      const z = usePortfolio.getState().zoomProgress;
      if (Math.abs(z - last) > 0.0005) {
        last = z;
        if (fillRef.current)
          fillRef.current.style.transform = `scaleY(${z.toFixed(4)})`;
        if (pctRef.current)
          pctRef.current.textContent = `${Math.round(z * 100)}%`;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const th = starfield.layers.deepReveal.threshold;

  return (
    <div className="hidden md:flex flex-col items-center gap-2.5">
      <span className="font-mono text-[10px] uppercase tracking-widest text-ink-dim">
        {site.hud.depthLabel}
      </span>
      <div className="gauge-track" role="presentation">
        <div ref={fillRef} className="gauge-fill" />
        <div
          className="gauge-marker"
          style={{ top: `${th * 100}%` }}
          title="deep field reveal"
        />
      </div>
      <span ref={pctRef} className="font-mono text-[10px] text-ink-dim">
        0%
      </span>
    </div>
  );
}

export default function Hud() {
  const active = usePortfolio((s) => s.activeSection);
  const section = sectionById.get(active);

  return (
    <>
      {/* bottom-left: arrival status + hints */}
      <div className="absolute left-4 md:left-6 bottom-4 md:bottom-6 select-none">
        <p className="font-mono text-[10px] uppercase tracking-widest text-ink-dim">
          {site.hud.arrivedPrefix}
        </p>
        <ScrambleLabel text={section?.label ?? "—"} />
        <Telemetry />
        <VoyageLog />
        <p className="font-mono text-[11px] text-ink-dim mt-2 hidden md:block">
          {site.hud.scrollHint} · {site.hud.terminalHint}
        </p>
      </div>

      {/* right edge: depth gauge */}
      <div className="absolute right-4 md:right-6 top-1/2 -translate-y-1/2">
        <DepthGauge />
      </div>
    </>
  );
}
