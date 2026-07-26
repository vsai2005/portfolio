import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";
import { z } from "zod";
import { about, projects, site, skills, timeline } from "@/lib/content";

export const runtime = "nodejs";

/**
 * The ship's AI copilot — "ask my portfolio anything." Answers are
 * grounded ONLY in the same /content JSON that renders the site, so the
 * copilot can never invent credentials. Without ANTHROPIC_API_KEY the
 * endpoint degrades gracefully to a keyword lookup + contact pointer,
 * mirroring the contact route's zero-config behavior.
 */

const Body = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().trim().min(1).max(1500),
      }),
    )
    .min(1)
    .max(16),
});

/* compact grounding corpus — strip 3D-only fields (diagram positions) */
const CORPUS = JSON.stringify({
  identity: {
    name: site.name,
    role: site.role,
    tagline: site.tagline,
    location: site.location,
    email: site.email,
    linkedin: site.linkedin,
    github: site.github,
  },
  about,
  projects: projects.map((p) => ({
    title: p.title,
    subtitle: p.subtitle,
    period: p.period,
    hook: p.hook,
    stack: p.tags,
    stats: p.stats,
    narrative: p.narrative,
    links: p.links,
  })),
  skills: skills.map((s) => ({ skill: s.label, proficiency: s.proficiency })),
  experience: timeline,
});

const SYSTEM = `You are the shipboard AI copilot of ${site.name}'s interactive portfolio ("The Universe"). Visitors — often recruiters — ask you about Sai's skills, projects, and experience.

Rules:
- Answer ONLY from the DATA below. If the answer isn't in the data, say so briefly and suggest emailing ${site.email}.
- Be concise: 1-4 sentences. Lead with the direct answer.
- Tone: professional with a light starship-computer flavor. No emoji.
- Never invent numbers, employers, or credentials.

DATA:
${CORPUS}`;

function offlineAnswer(question: string): string {
  const q = question.toLowerCase();
  const hit = projects.find(
    (p) =>
      p.title.toLowerCase().includes(q) ||
      p.tags.some((t) => q.includes(t.toLowerCase())),
  );
  const skillHit = skills.find((s) => q.includes(s.label.toLowerCase()));
  if (hit)
    return `${hit.title} — ${hit.hook} Stack: ${hit.tags.join(", ")}. (Copilot AI offline — set ANTHROPIC_API_KEY for full answers.)`;
  if (skillHit)
    return `Yes — ${skillHit.label} is in ${site.shortName}'s toolkit at ${Math.round(skillHit.proficiency * 100)}% proficiency. (Copilot AI offline — set ANTHROPIC_API_KEY for full answers.)`;
  return `Copilot AI core is offline (no ANTHROPIC_API_KEY configured). Quick facts: ${site.name} — ${site.role}. Explore worlds 2–5 for projects, or email ${site.email}.`;
}

export async function POST(req: Request) {
  let parsed: z.infer<typeof Body>;
  try {
    parsed = Body.parse(await req.json());
  } catch {
    return NextResponse.json({ ok: false, error: "invalid" }, { status: 400 });
  }

  if (!process.env.ANTHROPIC_API_KEY) {
    const last = parsed.messages[parsed.messages.length - 1];
    return NextResponse.json({ ok: true, answer: offlineAnswer(last.content) });
  }

  try {
    const client = new Anthropic();
    const response = await client.messages.create({
      model: "claude-opus-4-8",
      max_tokens: 1024,
      thinking: { type: "adaptive" },
      output_config: { effort: "low" },
      system: [
        {
          type: "text",
          text: SYSTEM,
          cache_control: { type: "ephemeral" },
        },
      ],
      messages: parsed.messages,
    });
    const answer = response.content
      .filter((b) => b.type === "text")
      .map((b) => b.text)
      .join("")
      .trim();
    return NextResponse.json({
      ok: true,
      answer: answer || "Signal lost — try rephrasing that.",
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "copilot_unavailable" },
      { status: 502 },
    );
  }
}
