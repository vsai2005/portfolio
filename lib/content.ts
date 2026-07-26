/**
 * The single validated content entry point.
 * Components import from here and only ever READ — never hardcode copy.
 * Zod parses at module init, so malformed content fails fast (and fails
 * CI via `pnpm validate`, which re-runs these schemas in Node).
 */
import aboutJson from "@/content/about.json";
import certificationsJson from "@/content/certifications.json";
import projectsJson from "@/content/projects.json";
import siteJson from "@/content/site.json";
import skillsJson from "@/content/skills.json";
import starfieldJson from "@/content/starfield.json";
import timelineJson from "@/content/timeline.json";
import {
  AboutSchema,
  CertificationsSchema,
  ProjectsSchema,
  SiteSchema,
  SkillsSchema,
  StarfieldSchema,
  TimelineSchema,
  type Project,
  type SectionMeta,
} from "@/lib/schema/content";

export const site = SiteSchema.parse(siteJson);
export const projects = ProjectsSchema.parse(projectsJson);
export const skills = SkillsSchema.parse(skillsJson);
export const timeline = TimelineSchema.parse(timelineJson);
export const about = AboutSchema.parse(aboutJson);
export const certifications = CertificationsSchema.parse(certificationsJson);
export const starfield = StarfieldSchema.parse(starfieldJson);

/* Derived lookups ---------------------------------------------------- */

export const projectById: ReadonlyMap<string, Project> = new Map(
  projects.map((p) => [p.id, p]),
);

export const sectionById: ReadonlyMap<string, SectionMeta> = new Map(
  site.sections.map((s) => [s.id, s]),
);

export const sectionIds = site.sections.map((s) => s.id);

export function sectionIndex(id: string): number {
  return Math.max(0, sectionIds.indexOf(id));
}

/* Cross-file integrity: every project section must have project data. */
for (const s of site.sections) {
  if (s.kind === "project" && !projectById.has(s.id)) {
    throw new Error(`site.json section "${s.id}" has no entry in projects.json`);
  }
}
