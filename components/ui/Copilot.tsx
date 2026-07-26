"use client";

import { useEffect, useRef, useState } from "react";
import { site } from "@/lib/content";
import { usePortfolio } from "@/lib/state/store";

type Msg = { role: "user" | "assistant"; content: string };

/**
 * "Ask my portfolio anything" — a floating copilot orb that opens a chat
 * grounded in the site's own content (via /api/copilot). The living demo
 * of the pilot's actual field: an AI engineer whose resume answers
 * questions about itself.
 */
export default function Copilot() {
  const photoMode = usePortfolio((s) => s.photoMode);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([
    {
      role: "assistant",
      content: `Copilot online. Ask me anything about ${site.shortName}'s projects, skills, or experience.`,
    },
  ]);
  const inputRef = useRef<HTMLInputElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bodyRef.current?.scrollTo({ top: bodyRef.current.scrollHeight });
  }, [msgs, open]);

  useEffect(() => {
    if (open) window.setTimeout(() => inputRef.current?.focus(), 60);
  }, [open]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const el = inputRef.current;
    const text = el?.value.trim();
    if (!el || !text || busy) return;
    el.value = "";
    const history: Msg[] = [...msgs.slice(-10), { role: "user", content: text }];
    setMsgs((m) => [...m, { role: "user", content: text }]);
    setBusy(true);
    try {
      const res = await fetch("/api/copilot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // API expects alternating turns starting with user — drop the greeting
        body: JSON.stringify({
          messages: history.filter(
            (m, i) => !(i === 0 && m.role === "assistant"),
          ),
        }),
      });
      const data = (await res.json()) as { answer?: string };
      setMsgs((m) => [
        ...m,
        {
          role: "assistant",
          content:
            data.answer ??
            `Transmission failed — email ${site.email} instead.`,
        },
      ]);
    } catch {
      setMsgs((m) => [
        ...m,
        {
          role: "assistant",
          content: `Transmission failed — email ${site.email} instead.`,
        },
      ]);
    } finally {
      setBusy(false);
    }
  }

  if (photoMode) return null;

  return (
    <div className="copilot">
      {open && (
        <div className="copilot-panel glass" role="dialog" aria-label="AI copilot chat">
          <div className="copilot-head">
            <span>
              <span className="sys-dot" />
              SHIP COPILOT · AI
            </span>
            <button
              type="button"
              className="copilot-x"
              aria-label="Close copilot"
              onClick={() => setOpen(false)}
            >
              ✕
            </button>
          </div>
          <div ref={bodyRef} className="copilot-body" data-scroll>
            {msgs.map((m, i) => (
              <div key={i} className={`copilot-msg ${m.role}`}>
                {m.content}
              </div>
            ))}
            {busy && <div className="copilot-msg assistant copilot-typing">▋</div>}
          </div>
          <form className="copilot-input-row" onSubmit={send}>
            <input
              ref={inputRef}
              className="copilot-input"
              placeholder="Does he know YOLOv8?…"
              aria-label="Ask the copilot"
              maxLength={500}
              autoComplete="off"
            />
            <button type="submit" className="btn btn-primary copilot-send" disabled={busy}>
              →
            </button>
          </form>
        </div>
      )}
      <button
        type="button"
        className="copilot-orb"
        aria-label={open ? "Close AI copilot" : "Ask the AI copilot"}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        AI
      </button>
    </div>
  );
}
