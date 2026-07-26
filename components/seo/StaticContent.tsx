import {
  about,
  projects,
  site,
  skills,
  timeline,
} from "@/lib/content";

/**
 * Server component — the complete portfolio as semantic HTML, rendered
 * at build time. Screen readers and crawlers get everything the 3D
 * experience shows; no-JS visitors see a functional banner (PRD 8.4).
 */
export default function StaticContent() {
  return (
    <>
      <noscript>
        <div
          style={{
            position: "fixed",
            inset: "auto 0 0 0",
            padding: "14px 20px",
            background: "#0a0d16",
            color: "#e8ecf5",
            borderTop: "1px solid rgba(255,255,255,0.12)",
            fontFamily: "system-ui, sans-serif",
            fontSize: "14px",
            zIndex: 90,
          }}
        >
          This portfolio is an interactive 3D experience that needs
          JavaScript. The full content is on this page as text — or email{" "}
          <a href={`mailto:${site.email}`} style={{ color: "#39ff8b" }}>
            {site.email}
          </a>
          .
        </div>
      </noscript>

      <section className="sr-only" aria-hidden="false">
        <h1>
          {site.name} — {site.role}
        </h1>
        <p>{about.hero.title}</p>
        <p>{about.hero.body}</p>
        {about.chapters.map((c) => (
          <p key={c.heading}>
            <strong>{c.heading}.</strong> {c.body}
          </p>
        ))}
        <p>
          {about.education.degree}, {about.education.school},{" "}
          {about.education.period}.
        </p>

        <h2>Projects</h2>
        {projects.map((p) => (
          <article key={p.id}>
            <h3>
              {p.title} — {p.subtitle} ({p.period})
            </h3>
            <p>{p.hook}</p>
            <ul>
              {p.stats.map((s) => (
                <li key={s.label}>
                  {s.label}: {s.value}
                </li>
              ))}
            </ul>
            {p.narrative.map((n) => (
              <p key={n.heading}>
                <strong>{n.heading}.</strong> {n.body}
              </p>
            ))}
            <p>Stack: {p.tags.join(", ")}</p>
            {p.links.live && <a href={p.links.live}>Live site</a>}
          </article>
        ))}

        <h2>Skills</h2>
        <ul>
          {skills.map((s) => (
            <li key={s.id}>{s.label}</li>
          ))}
        </ul>

        <h2>Experience</h2>
        {timeline.map((t) => (
          <article key={t.id}>
            <h3>
              {t.role}, {t.org} ({t.period}, {t.location})
            </h3>
            <ul>
              {t.bullets.map((b) => (
                <li key={b}>{b}</li>
              ))}
            </ul>
          </article>
        ))}

        <h2>Contact</h2>
        <p>
          Email: <a href={`mailto:${site.email}`}>{site.email}</a> · Phone:{" "}
          {site.phone} · <a href={site.linkedin}>LinkedIn</a> ·{" "}
          <a href={site.github}>GitHub</a> ·{" "}
          <a href={site.resume}>Resume (PDF)</a>
        </p>
      </section>
    </>
  );
}
