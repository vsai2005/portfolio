"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { site, sectionIds } from "@/lib/content";
import { initAudio, getAudio } from "@/lib/audio/AudioEngine";
import { warpTo } from "@/lib/motion/warp";
import { usePortfolio } from "@/lib/state/store";

/**
 * The developer terminal easter egg (PRD 4.9). Trigger: press `~` (or
 * backtick), or literally type s-u-d-o anywhere outside an input. The
 * screen tears (CSS glitch) and matrix rain floods for ~0.9s before the
 * shell appears. Commands drive the SAME store actions as the visible
 * UI — `cd projects/heliosphere` runs the exact warpTo() the nav uses.
 */

type Line = { text: string; cls?: "dim" | "err" };

const HELP: Line[] = [
  { text: "available commands:" },
  { text: "  help                     this screen", cls: "dim" },
  { text: "  ls                       list worlds", cls: "dim" },
  { text: "  cd projects/<id>         warp to a world (cd <id> works too)", cls: "dim" },
  { text: "  zoom in | out | reset    fly the depth axis", cls: "dim" },
  { text: "  whoami                   pilot identity", cls: "dim" },
  { text: "  mute                     toggle sound", cls: "dim" },
  { text: "  clear                    clear the buffer", cls: "dim" },
  { text: "  exit                     close the terminal", cls: "dim" },
];

function MatrixRain({ active }: { active: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!active) return;
    const cv = ref.current;
    const ctx = cv?.getContext("2d");
    if (!cv || !ctx) return;
    cv.width = window.innerWidth;
    cv.height = window.innerHeight;
    const cols = Math.floor(cv.width / 14);
    const drops = new Array(cols).fill(0).map(() => Math.random() * -40);
    const glyphs = "アイウエオカキクケコサシスセソ0123456789<>/=+*";
    let raf = 0;
    const draw = () => {
      ctx.fillStyle = "rgba(5,6,10,0.18)";
      ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.fillStyle = "#39ff8b";
      ctx.font = "13px monospace";
      for (let i = 0; i < cols; i++) {
        const ch = glyphs[(Math.random() * glyphs.length) | 0];
        ctx.fillText(ch, i * 14, drops[i] * 15);
        if (drops[i] * 15 > cv.height && Math.random() > 0.975) drops[i] = 0;
        drops[i]++;
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [active]);
  if (!active) return null;
  return <canvas ref={ref} className="matrix-rain" aria-hidden="true" />;
}

export default function Terminal() {
  const open = usePortfolio((s) => s.terminalOpen);
  const setOpen = usePortfolio((s) => s.setTerminalOpen);
  const [phase, setPhase] = useState<"closed" | "glitch" | "shell">("closed");
  const [lines, setLines] = useState<Line[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const seqRef = useRef<{ buf: string; t: number }>({ buf: "", t: 0 });

  const print = useCallback((batch: Line[]) => {
    setLines((prev) => [...prev, ...batch].slice(-200));
  }, []);

  /* open/close choreography */
  useEffect(() => {
    if (open) {
      initAudio();
      const reduced = usePortfolio.getState().reducedMotion;
      setPhase("glitch");
      setLines([
        { text: `srv-os v2.0 — unauthorized shell detected`, cls: "dim" },
        { text: `welcome aboard, pilot. type "help" to begin.` },
      ]);
      const t = window.setTimeout(
        () => {
          setPhase("shell");
          window.setTimeout(() => inputRef.current?.focus(), 30);
        },
        reduced ? 30 : 900,
      );
      return () => window.clearTimeout(t);
    }
    setPhase("closed");
  }, [open]);

  /* global triggers: ~ / ` or typing s-u-d-o */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      const typing =
        el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA");
      if (typing) return;
      if (e.key === "~" || e.key === "`") {
        e.preventDefault();
        setOpen(!usePortfolio.getState().terminalOpen);
        return;
      }
      if (/^[a-z]$/i.test(e.key)) {
        const now = performance.now();
        const s = seqRef.current;
        s.buf = (now - s.t > 1600 ? "" : s.buf) + e.key.toLowerCase();
        s.t = now;
        if (s.buf.endsWith("sudo")) {
          s.buf = "";
          setOpen(true);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setOpen]);

  /* autoscroll */
  useEffect(() => {
    bodyRef.current?.scrollTo({ top: bodyRef.current.scrollHeight });
  }, [lines, phase]);

  const run = useCallback(
    (raw: string) => {
      const input = raw.trim();
      if (!input) return;
      print([{ text: `pilot@srv:~$ ${input}`, cls: "dim" }]);
      const [cmd, ...rest] = input.split(/\s+/);
      const arg = rest.join(" ");
      const store = usePortfolio.getState();

      switch (cmd.toLowerCase()) {
        case "help":
          print(HELP);
          break;
        case "ls":
          print(
            site.sections.map((s) => ({
              text: `  ${s.kind === "project" ? "projects/" : ""}${s.id}${s.id === store.activeSection ? "   ← you are here" : ""}`,
              cls: "dim" as const,
            })),
          );
          break;
        case "cd": {
          const id = arg.replace(/^projects\//, "").replace(/\/$/, "");
          if (sectionIds.includes(id)) {
            print([{ text: `warping to ${id}…` }]);
            window.setTimeout(() => {
              setOpen(false);
              warpTo(id);
            }, 220);
          } else {
            print([{ text: `cd: no such world: ${arg || "(empty)"}`, cls: "err" }]);
          }
          break;
        }
        case "zoom": {
          // depth is scroll-driven — fly the ship by scrolling the page
          const max = Math.max(
            1,
            document.documentElement.scrollHeight - window.innerHeight,
          );
          if (arg === "in") {
            window.scrollBy({ top: max * 0.34, behavior: "smooth" });
            print([{ text: "descending…" }]);
          } else if (arg === "out") {
            window.scrollBy({ top: -max * 0.34, behavior: "smooth" });
            print([{ text: "pulling back…" }]);
          } else if (arg === "reset") {
            window.scrollTo({ top: 0, behavior: "smooth" });
            print([{ text: "depth reset." }]);
          } else {
            print([{ text: "usage: zoom in | out | reset", cls: "err" }]);
          }
          break;
        }
        case "whoami":
          print([
            { text: `${site.name}` },
            { text: `${site.role}`, cls: "dim" },
            { text: `${site.email} · ${site.location}`, cls: "dim" },
          ]);
          break;
        case "mute": {
          const engine = initAudio();
          engine.setMuted(!usePortfolio.getState().isMuted);
          print([
            { text: usePortfolio.getState().isMuted ? "sound off." : "sound on." },
          ]);
          break;
        }
        case "clear":
          setLines([]);
          break;
        case "exit":
          setOpen(false);
          break;
        default:
          print([
            { text: `command not found: ${cmd} — try "help"`, cls: "err" },
          ]);
      }
      getAudio()?.sfx("ping");
    },
    [print, setOpen],
  );

  if (!open) return null;

  return (
    <div className={`terminal-shell ${phase === "glitch" ? "glitching" : ""}`}>
      <MatrixRain active={phase === "glitch"} />
      {phase === "shell" && (
        <div className="terminal" role="dialog" aria-label="Developer terminal">
          <div className="terminal-head">
            <span>srv-os // remote shell</span>
            <span>esc or `exit` to close</span>
          </div>
          <div ref={bodyRef} className="terminal-body" data-scroll>
            {lines.map((l, i) => (
              <div key={i} className={l.cls}>
                {l.text}
              </div>
            ))}
          </div>
          <form
            className="terminal-input-row"
            onSubmit={(e) => {
              e.preventDefault();
              const el = inputRef.current;
              if (!el) return;
              run(el.value);
              el.value = "";
            }}
          >
            <span aria-hidden="true">pilot@srv:~$</span>
            <input
              ref={inputRef}
              className="terminal-input"
              aria-label="Terminal command"
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              onKeyDown={(e) => {
                if (e.key === "Escape") setOpen(false);
              }}
            />
          </form>
        </div>
      )}
    </div>
  );
}
