"use client";

import { useState } from "react";

type Status = "idle" | "sending" | "sent" | "error";

/**
 * The transmission console. Posts to /api/contact (edge route → Resend).
 * `company` is a honeypot field — humans never see it; bots that fill it
 * get a polite 200 and their message goes nowhere.
 */
export default function ContactForm() {
  const [status, setStatus] = useState<Status>("idle");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (status === "sending") return;
    const form = e.currentTarget;
    const data = Object.fromEntries(new FormData(form).entries());
    setStatus("sending");
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error(String(res.status));
      setStatus("sent");
      form.reset();
    } catch {
      setStatus("error");
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3" aria-label="Contact form">
      <p className="eyebrow">Send a transmission</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="block">
          <span className="sr-only">Your name</span>
          <input
            className="field"
            name="name"
            placeholder="Your name"
            required
            maxLength={120}
            autoComplete="name"
          />
        </label>
        <label className="block">
          <span className="sr-only">Your email</span>
          <input
            className="field"
            name="email"
            type="email"
            placeholder="you@example.com"
            required
            maxLength={200}
            autoComplete="email"
          />
        </label>
      </div>
      <label className="block">
        <span className="sr-only">Message</span>
        <textarea
          className="field min-h-28 resize-y"
          name="message"
          placeholder="What are we building?"
          required
          maxLength={4000}
        />
      </label>
      {/* honeypot — invisible to humans */}
      <input
        className="hidden"
        type="text"
        name="company"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
      />
      <div className="flex items-center gap-4">
        <button
          type="submit"
          className="btn btn-primary"
          disabled={status === "sending"}
        >
          {status === "sending" ? "Transmitting…" : "Transmit →"}
        </button>
        <span aria-live="polite" className="text-sm text-ink-dim">
          {status === "sent" && "Signal received. I'll reply soon."}
          {status === "error" && (
            <span className="text-danger">
              Transmission failed — email me directly instead.
            </span>
          )}
        </span>
      </div>
    </form>
  );
}
