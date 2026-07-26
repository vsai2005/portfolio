"use client";

import { useRef } from "react";
import {
  about,
  certifications,
  projects,
  site,
  skills,
  timeline,
} from "@/lib/content";
import { warpTo } from "@/lib/motion/warp";
import type { Project, SectionMeta } from "@/lib/schema/content";
import { usePortfolio } from "@/lib/state/store";
import ContactForm from "../ContactForm";

/**
 * Layer C content cards. Plain HTML/CSS glass above the canvas — nothing
 * interactive is a 3D object except the diagram nodes themselves.
 * Every string here comes from /content JSON (Invariant 3).
 */

function Card({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLElement>(null);

  /* holographic tilt — mouse only, CSS-var writes, zero re-renders */
  const onMove = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    if (usePortfolio.getState().reducedMotion) return;
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5;
    const py = (e.clientY - r.top) / r.height - 0.5;
    el.style.setProperty("--rx", `${(-py * 3).toFixed(2)}deg`);
    el.style.setProperty("--ry", `${(px * 4).toFixed(2)}deg`);
  };
  const onLeave = () => {
    const el = ref.current;
    if (!el) return;
    el.style.setProperty("--rx", "0deg");
    el.style.setProperty("--ry", "0deg");
  };

  return (
    <article
      ref={ref}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      className={`glass p-6 md:p-7 ${className}`}
    >
      {children}
    </article>
  );
}

/* ------------------------------ intro ------------------------------ */

function IntroCards() {
  return (
    <>
      <Card>
        <p className="eyebrow">{about.hero.eyebrow}</p>
        <h1 className="font-display text-[clamp(1.9rem,4.2vw,3.1rem)] leading-[1.06] font-bold mt-3">
          {about.hero.title}
        </h1>
        <p className="text-ink-dim leading-relaxed mt-4">{about.hero.body}</p>
        <div className="flex flex-wrap gap-3 mt-6">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => warpTo(site.landingSection)}
          >
            Explore the worlds →
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => warpTo("contact")}
          >
            Open a channel
          </button>
        </div>
      </Card>

      {about.chapters.map((c) => (
        <Card key={c.heading}>
          <h2 className="font-display text-lg font-semibold">{c.heading}</h2>
          <p className="text-ink-dim text-sm leading-relaxed mt-2">{c.body}</p>
        </Card>
      ))}

      <Card>
        <p className="eyebrow">Education</p>
        <h2 className="font-display font-semibold mt-2">{about.education.degree}</h2>
        <p className="text-ink-dim text-sm mt-1">
          {about.education.school} · {about.education.period}
        </p>
        {certifications.length > 0 && (
          <ul className="mt-4 space-y-2">
            {certifications.map((c) => (
              <li key={c.id} className="text-sm text-ink-dim">
                <span className="text-ink">{c.title}</span> — {c.issuer},{" "}
                {c.year}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}

/* ----------------------------- project ----------------------------- */

function ProjectCards({ project }: { project: Project }) {
  return (
    <>
      <Card>
        <p className="eyebrow" style={{ color: project.theme.accent }}>
          {project.subtitle} · {project.period}
        </p>
        <h1 className="font-display text-[clamp(1.7rem,3.6vw,2.6rem)] leading-[1.08] font-bold mt-3">
          {project.title}
        </h1>
        <p className="text-ink-dim leading-relaxed mt-3">{project.hook}</p>
        <div className="flex flex-wrap gap-1.5 mt-5">
          {project.tags.map((t) => (
            <span key={t} className="tag">
              {t}
            </span>
          ))}
        </div>
      </Card>

      <Card>
        <p className="eyebrow">Key readings</p>
        <div className="grid grid-cols-2 gap-2.5 mt-3">
          {project.stats.map((s) => (
            <div key={s.label} className="stat-chip">
              <span
                className="font-display font-semibold text-lg"
                style={{ color: project.theme.accent }}
              >
                {s.value}
              </span>
              <span className="text-ink-dim text-xs">{s.label}</span>
            </div>
          ))}
        </div>
      </Card>

      {project.narrative.map((n, i) => (
        <Card key={n.heading}>
          <p className="eyebrow">
            {String(i + 1).padStart(2, "0")} / {project.narrative.length}
          </p>
          <h2 className="font-display text-lg font-semibold mt-2">{n.heading}</h2>
          <p className="text-ink-dim text-sm leading-relaxed mt-2">{n.body}</p>
        </Card>
      ))}

      <Card>
        <h2 className="font-display font-semibold">Fly the architecture</h2>
        <p className="text-ink-dim text-sm leading-relaxed mt-2">
          The node graph floating in this world is the real system diagram —
          hover a node to ping it, click to fly in for detail.
        </p>
        {(project.links.live || project.links.github) && (
          <div className="flex flex-wrap gap-3 mt-4">
            {project.links.live && (
              <a
                className="btn btn-primary"
                href={project.links.live}
                target="_blank"
                rel="noreferrer"
              >
                Visit live ↗
              </a>
            )}
            {project.links.github && (
              <a
                className="btn btn-ghost"
                href={project.links.github}
                target="_blank"
                rel="noreferrer"
              >
                GitHub ↗
              </a>
            )}
          </div>
        )}
      </Card>
    </>
  );
}

/* ------------------------------ skills ----------------------------- */

const RING_NAMES: Record<number, string> = {
  1: "Languages",
  2: "AI / ML",
  3: "IoT / Embedded",
  4: "Web · Backend · Data",
  5: "Tooling",
  6: "Beyond",
};

function SkillsCards() {
  const rings = [...new Set(skills.map((s) => s.ring))].sort();
  return (
    <>
      <Card>
        <p className="eyebrow">Skills constellation</p>
        <h1 className="font-display text-3xl font-bold mt-3">
          Six rings, one orbit.
        </h1>
        <p className="text-ink-dim text-sm leading-relaxed mt-3">
          Every skill is a star in the constellation spinning beside you —
          ring by ring, from core languages outward to tooling.
        </p>
      </Card>
      {rings.map((ring) => (
        <Card key={ring}>
          <p className="eyebrow">
            Ring {ring} · {RING_NAMES[ring] ?? "Systems"}
          </p>
          <ul className="mt-3 space-y-3">
            {skills
              .filter((s) => s.ring === ring)
              .map((s) => (
                <li key={s.id}>
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-sm">{s.label}</span>
                    <span className="text-ink-dim text-xs font-mono">
                      {Math.round(s.proficiency * 100)}%
                    </span>
                  </div>
                  <div className="h-1 rounded-full bg-white/10 mt-1.5 overflow-hidden">
                    <div
                      className="skill-fill"
                      style={{ width: `${s.proficiency * 100}%` }}
                    />
                  </div>
                </li>
              ))}
          </ul>
        </Card>
      ))}
    </>
  );
}

/* ----------------------------- timeline ---------------------------- */

function TimelineCards() {
  return (
    <>
      <Card>
        <p className="eyebrow">Voyage log</p>
        <h1 className="font-display text-3xl font-bold mt-3">
          Stops along the route.
        </h1>
      </Card>
      {timeline.map((t) => (
        <Card key={t.id}>
          <p className="eyebrow">
            {t.period} · {t.location}
          </p>
          <h2 className="font-display text-lg font-semibold mt-2">{t.role}</h2>
          <p className="text-ink-dim text-sm mt-0.5">{t.org}</p>
          <ul className="mt-3 space-y-2">
            {t.bullets.map((b) => (
              <li key={b} className="text-ink-dim text-sm leading-relaxed pl-4 relative">
                <span className="absolute left-0 top-[0.55em] w-1.5 h-1.5 rounded-full bg-accent/70" />
                {b}
              </li>
            ))}
          </ul>
        </Card>
      ))}
    </>
  );
}

/* ----------------------------- contact ----------------------------- */

function ContactCards() {
  return (
    <>
      <Card>
        <p className="eyebrow">Transmission</p>
        <h1 className="font-display text-3xl font-bold mt-3">
          Open a channel.
        </h1>
        <p className="text-ink-dim text-sm leading-relaxed mt-3">
          {site.location} · usually replies within a day.
        </p>
        <ul className="mt-5 space-y-2 text-sm">
          <li>
            <a className="underline underline-offset-4 decoration-white/25 hover:decoration-accent" href={`mailto:${site.email}`}>
              {site.email}
            </a>
          </li>
          <li>
            <a className="underline underline-offset-4 decoration-white/25 hover:decoration-accent" href={`tel:${site.phone.replace(/[^+\d]/g, "")}`}>
              {site.phone}
            </a>
          </li>
          <li className="flex gap-4">
            <a className="underline underline-offset-4 decoration-white/25 hover:decoration-accent" href={site.linkedin} target="_blank" rel="noreferrer">
              LinkedIn ↗
            </a>
            <a className="underline underline-offset-4 decoration-white/25 hover:decoration-accent" href={site.github} target="_blank" rel="noreferrer">
              GitHub ↗
            </a>
            <a className="underline underline-offset-4 decoration-white/25 hover:decoration-accent" href={site.resume} download>
              Resume ↓
            </a>
          </li>
        </ul>
      </Card>
      <Card>
        <ContactForm />
      </Card>
      <Card>
        <p className="text-ink-dim text-sm leading-relaxed font-mono">
          {site.hud.terminalHint} — <span className="text-accent">cd projects/heliosphere</span>,{" "}
          <span className="text-accent">zoom in</span>, <span className="text-accent">exit</span>.
        </p>
      </Card>
    </>
  );
}

/* ------------------------------ switch ----------------------------- */

export default function SectionCards({ section }: { section: SectionMeta }) {
  switch (section.kind) {
    case "intro":
      return <IntroCards />;
    case "project": {
      const p = projects.find((x) => x.id === section.id);
      return p ? <ProjectCards project={p} /> : null;
    }
    case "skills":
      return <SkillsCards />;
    case "timeline":
      return <TimelineCards />;
    case "contact":
      return <ContactCards />;
  }
}
