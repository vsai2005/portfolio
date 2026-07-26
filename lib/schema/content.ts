import { z } from "zod";

/* ------------------------------------------------------------------ */
/* Content schemas — Zod doubles as the TypeScript source of truth.    */
/* Components only ever READ data validated by these schemas (FR-10).  */
/* ------------------------------------------------------------------ */

const hex = z.string().regex(/^#([0-9a-fA-F]{6})$/, "expected #rrggbb");
const vec3 = z.tuple([z.number(), z.number(), z.number()]);

/* ---------------------------------- projects.json ----------------- */

export const DiagramNodeSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  detail: z.string().min(1),
  position: vec3,
});

export const DiagramEdgeSchema = z.object({ from: z.string(), to: z.string() });

export const DiagramSchema = z
  .object({
    nodes: z.array(DiagramNodeSchema),
    edges: z.array(DiagramEdgeSchema),
  })
  .superRefine((d, ctx) => {
    const ids = new Set(d.nodes.map((n) => n.id));
    for (const e of d.edges) {
      if (!ids.has(e.from) || !ids.has(e.to)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `edge ${e.from} → ${e.to} references a missing node id`,
        });
      }
    }
  });

export const ProjectSchema = z.object({
  id: z
    .string()
    .regex(/^[a-z0-9-]+$/, "ids are URL-safe: lowercase, hyphenated"),
  title: z.string().min(1),
  subtitle: z.string().min(1),
  hook: z.string().min(1),
  tags: z.array(z.string().min(1)).min(1),
  theme: z.object({
    accent: hex,
    hero: z.enum(["sun", "rover", "arch", "field"]),
  }),
  narrative: z
    .array(z.object({ heading: z.string().min(1), body: z.string().min(1) }))
    .min(1),
  stats: z
    .array(z.object({ label: z.string().min(1), value: z.string().max(24) }))
    .min(1),
  diagram: DiagramSchema,
  links: z.object({ live: z.string(), github: z.string() }),
  image: z.string(),
  period: z.string(),
});

export const ProjectsSchema = z.array(ProjectSchema).min(1);

/* ---------------------------------- skills.json ------------------- */

export const SkillSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  ring: z.number().int().min(1).max(6),
  proficiency: z.number().min(0).max(1),
  projects: z.array(z.string()),
});
export const SkillsSchema = z.array(SkillSchema).min(1);

/* ---------------------------------- timeline.json ----------------- */

export const TimelineStopSchema = z.object({
  id: z.string().min(1),
  role: z.string().min(1),
  org: z.string().min(1),
  period: z.string().min(1),
  location: z.string().min(1),
  bullets: z.array(z.string().min(1)).min(1),
});
export const TimelineSchema = z.array(TimelineStopSchema).min(1);

/* ---------------------------------- about.json -------------------- */

export const AboutSchema = z.object({
  hero: z.object({
    eyebrow: z.string(),
    title: z.string().min(1),
    body: z.string().min(1),
  }),
  chapters: z
    .array(z.object({ heading: z.string().min(1), body: z.string().min(1) }))
    .min(1),
  education: z.object({
    degree: z.string(),
    school: z.string(),
    period: z.string(),
  }),
});

/* ---------------------------------- certifications.json ----------- */

export const CertificationSchema = z.object({
  id: z.string(),
  title: z.string(),
  issuer: z.string(),
  year: z.string(),
  url: z.string(),
});
export const CertificationsSchema = z.array(CertificationSchema);

/* ---------------------------------- site.json --------------------- */

export const SectionKind = z.enum([
  "intro",
  "project",
  "skills",
  "timeline",
  "contact",
]);

export const SiteSchema = z.object({
  name: z.string().min(1),
  shortName: z.string().min(1),
  role: z.string().min(1),
  tagline: z.string().min(1),
  description: z.string().min(1),
  url: z.string().url(),
  email: z.string().email(),
  phone: z.string(),
  location: z.string(),
  linkedin: z.string().url(),
  github: z.string().url(),
  resume: z.string(),
  sections: z
    .array(
      z.object({
        id: z.string().regex(/^[a-z0-9-]+$/),
        label: z.string().min(1),
        kind: SectionKind,
      }),
    )
    .min(2),
  landingSection: z.string(),
  hud: z.object({
    scrollHint: z.string(),
    terminalHint: z.string(),
    depthLabel: z.string(),
    muteLabel: z.string(),
    arrivedPrefix: z.string(),
  }),
});

/* ---------------------------------- starfield.json ---------------- */

const springShape = z.object({
  mass: z.number().positive(),
  stiffness: z.number().positive(),
  damping: z.number().positive(),
});

export const StarfieldSchema = z.object({
  spring: springShape,
  zoom: z.object({
    min: z.number(),
    max: z.number(),
    keyboardStep: z.number().positive(),
  }),
  dollyFactor: z.number().min(0).max(0.2),
  camera: z.object({
    baseZ: z.number(),
    baseFOV: z.number(),
    near: z.number(),
    far: z.number(),
  }),
  parallax: z.object({ microMax: z.number() }),
  focus: z.object({ dolly: z.number(), lift: z.number() }),
  warp: z.object({
    duration: z.number().min(0.4).max(0.6),
    dashDistance: z.number(),
    fovKick: z.number(),
    blurStrength: z.number(),
    chromaStrength: z.number(),
  }),
  cursor: z.object({
    lensBase: z.number(),
    lensZoomGain: z.number(),
    lensRadius: z.number(),
  }),
  layers: z.object({
    backdrop: z.object({ radius: z.number() }),
    nebula: z.object({
      z: z.number(),
      size: z.number(),
      opacity: z.number(),
      recede: z.number(),
    }),
    near: z.object({
      count: z.number().int(),
      countMobile: z.number().int(),
      radius: z.tuple([z.number(), z.number()]),
      size: z.tuple([z.number(), z.number()]),
      zoomSize: z.number(),
      zoomOpacity: z.number(),
    }),
    far: z.object({
      count: z.number().int(),
      countMobile: z.number().int(),
      radius: z.tuple([z.number(), z.number()]),
      size: z.tuple([z.number(), z.number()]),
      zoomSize: z.number(),
      zoomOpacityStart: z.number(),
    }),
    deepReveal: z.object({
      count: z.number().int(),
      countMobile: z.number().int(),
      radius: z.tuple([z.number(), z.number()]),
      size: z.tuple([z.number(), z.number()]),
      threshold: z.number().min(0).max(1),
      fadeWidth: z.number(),
      zoomSize: z.number(),
    }),
  }),
  temperature: z.object({ cool: hex, white: hex, warm: hex }),
});

/* ---------------------------------- inferred types ---------------- */

export type Project = z.infer<typeof ProjectSchema>;
export type DiagramNode = z.infer<typeof DiagramNodeSchema>;
export type Skill = z.infer<typeof SkillSchema>;
export type TimelineStop = z.infer<typeof TimelineStopSchema>;
export type About = z.infer<typeof AboutSchema>;
export type Certification = z.infer<typeof CertificationSchema>;
export type Site = z.infer<typeof SiteSchema>;
export type StarfieldConfig = z.infer<typeof StarfieldSchema>;
export type SectionMeta = Site["sections"][number];
