/**
 * Structural content validation for CI — plain Node, zero deps.
 * The authoritative Zod schemas in lib/schema/content.ts also run at
 * module init, so `next build` fails on bad content either way; this
 * script gives fast, readable feedback before the build starts.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const read = (f) =>
  JSON.parse(readFileSync(resolve(process.cwd(), "content", f), "utf8"));

const errors = [];
const fail = (msg) => errors.push(msg);
const idRe = /^[a-z0-9-]+$/;

const site = read("site.json");
const projects = read("projects.json");
const skills = read("skills.json");
const timeline = read("timeline.json");
const about = read("about.json");
read("certifications.json");
const starfield = read("starfield.json");

/* site ↔ projects cross-integrity */
const projectIds = new Set(projects.map((p) => p.id));
for (const s of site.sections) {
  if (!idRe.test(s.id)) fail(`site section id "${s.id}" is not URL-safe`);
  if (s.kind === "project" && !projectIds.has(s.id))
    fail(`site section "${s.id}" (kind: project) has no entry in projects.json`);
}
const sectionIds = new Set(site.sections.map((s) => s.id));
if (!sectionIds.has(site.landingSection))
  fail(`landingSection "${site.landingSection}" is not a section`);

/* projects */
for (const p of projects) {
  if (!idRe.test(p.id)) fail(`project id "${p.id}" is not URL-safe`);
  if (!p.narrative?.length) fail(`project "${p.id}": narrative is empty`);
  for (const st of p.stats ?? []) {
    if (String(st.value).length > 24)
      fail(`project "${p.id}": stat "${st.label}" value too long (keep chips 2–4 words)`);
  }
  const nodeIds = new Set((p.diagram?.nodes ?? []).map((n) => n.id));
  for (const e of p.diagram?.edges ?? []) {
    if (!nodeIds.has(e.from) || !nodeIds.has(e.to))
      fail(`project "${p.id}": edge ${e.from} → ${e.to} references a missing node`);
  }
  for (const n of p.diagram?.nodes ?? []) {
    if (!Array.isArray(n.position) || n.position.length !== 3)
      fail(`project "${p.id}": node "${n.id}" position must be [x, y, z]`);
  }
}

/* skills */
for (const s of skills) {
  if (s.proficiency < 0 || s.proficiency > 1)
    fail(`skill "${s.id}": proficiency must be 0–1`);
  for (const pid of s.projects)
    if (!projectIds.has(pid))
      fail(`skill "${s.id}" links unknown project "${pid}"`);
}

/* timeline / about */
if (!timeline.length) fail("timeline.json is empty");
if (!about?.hero?.title) fail("about.json hero.title missing");

/* starfield tunables sanity */
const sp = starfield?.spring ?? {};
for (const k of ["mass", "stiffness", "damping"])
  if (!(sp[k] > 0)) fail(`starfield.spring.${k} must be > 0`);
const th = starfield?.layers?.deepReveal?.threshold;
if (!(th > 0 && th < 1)) fail("starfield deepReveal.threshold must be in (0,1)");
if (!(starfield?.warp?.duration >= 0.4 && starfield?.warp?.duration <= 0.6))
  fail("starfield.warp.duration must stay within 400–600ms");

if (errors.length) {
  console.error(`✗ content validation failed (${errors.length}):`);
  for (const e of errors) console.error("  -", e);
  process.exit(1);
}
console.log("✓ content validated — all worlds green");
