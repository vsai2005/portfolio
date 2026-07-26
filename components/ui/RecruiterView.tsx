"use client";

import { useEffect } from "react";
import { about, projects, site, skills, timeline } from "@/lib/content";
import { usePortfolio } from "@/lib/state/store";

/**
 * Recruiter mode — the whole universe collapsed into a clean, printable
 * one-page CV. Same content JSON as the 3D experience; zero spectacle.
 * The print stylesheet strips everything else, so "Print / Save PDF"
 * produces a real document.
 */
export default function RecruiterView() {
  const open = usePortfolio((s) => s.cvOpen);
  const setOpen = usePortfolio((s) => s.setCvOpen);

  useEffect(() => {
    document.body.classList.toggle("cv-open", open);
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.classList.remove("cv-open");
    };
  }, [open, setOpen]);

  if (!open) return null;

  return (
    <div className="cv-layer" data-scroll>
      <div className="cv-doc">
        <div className="cv-actions">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => window.print()}
          >
            Print / Save PDF
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>
            ✕ Back to the universe
          </button>
        </div>

        <h1>{site.name}</h1>
        <p>
          {site.role} · {site.location}
        </p>
        <p>
          <a href={`mailto:${site.email}`}>{site.email}</a> · {site.phone} ·{" "}
          <a href={site.linkedin}>LinkedIn</a> · <a href={site.github}>GitHub</a>
        </p>

        <h2>Profile</h2>
        <p>{about.hero.body}</p>

        <h2>Projects</h2>
        {projects.map((p) => (
          <div key={p.id}>
            <h3>
              {p.title} — {p.subtitle} ({p.period})
            </h3>
            <p>{p.hook}</p>
            <p>
              <strong>Stack:</strong> {p.tags.join(", ")} ·{" "}
              <strong>Key results:</strong>{" "}
              {p.stats.map((s) => `${s.value} ${s.label}`).join(" · ")}
            </p>
          </div>
        ))}

        <h2>Experience</h2>
        {timeline.map((t) => (
          <div key={t.id}>
            <h3>
              {t.role} · {t.org}
            </h3>
            <p>
              {t.period} · {t.location}
            </p>
            <ul>
              {t.bullets.map((b) => (
                <li key={b}>{b}</li>
              ))}
            </ul>
          </div>
        ))}

        <h2>Skills</h2>
        <p>{skills.map((s) => s.label).join(" · ")}</p>

        <h2>Education</h2>
        <p>
          {about.education.degree} — {about.education.school} ·{" "}
          {about.education.period}
        </p>
      </div>
    </div>
  );
}
