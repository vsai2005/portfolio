import { NextResponse, after } from "next/server";
import { z } from "zod";

export const runtime = "nodejs";

/**
 * Contact transmission endpoint. Validates with Zod, drops honeypot
 * hits silently (bots get a happy 200), and delivers via Resend in
 * `after()` so the pilot's UI never waits on the email provider.
 * Without RESEND_API_KEY set, submissions are acknowledged and logged —
 * the form works in dev with zero configuration.
 */

const Body = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().email().max(200),
  message: z.string().trim().min(1).max(4000),
  company: z.string().max(200).optional().default(""), // honeypot
});

export async function POST(req: Request) {
  let parsed: z.infer<typeof Body>;
  try {
    parsed = Body.parse(await req.json());
  } catch {
    return NextResponse.json({ ok: false, error: "invalid" }, { status: 400 });
  }

  // Honeypot filled → pretend success, deliver nothing.
  if (parsed.company) return NextResponse.json({ ok: true });

  const key = process.env.RESEND_API_KEY;
  const to = process.env.CONTACT_TO_EMAIL;

  if (key && to) {
    const { name, email, message } = parsed;
    after(async () => {
      try {
        await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${key}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            from: "Portfolio <onboarding@resend.dev>",
            to: [to],
            reply_to: email,
            subject: `Transmission from ${name}`,
            text: `From: ${name} <${email}>\n\n${message}`,
          }),
        });
      } catch {
        // Delivery failures are logged by the platform; the sender
        // already got an optimistic ack + a visible mailto fallback.
      }
    });
  } else {
    console.log("[contact] (no RESEND_API_KEY — logging only)", {
      name: parsed.name,
      email: parsed.email,
    });
  }

  return NextResponse.json({ ok: true });
}
