import "server-only";
import { reportError } from "../observability";

interface SendEmailArgs {
  to: string;
  subject: string;
  html: string;
  text?: string;
  from?: string;
}

/**
 * Send an email via Resend.
 * Requires RESEND_API_KEY in .env.local.
 */
export async function sendEmail(args: SendEmailArgs): Promise<{ id: string } | null> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    reportError(new Error("RESEND_API_KEY not configured"), { route: "email:send" });
    return null;
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        from: args.from || process.env.EMAIL_FROM || "insights@iloveaimusic.com",
        to: args.to,
        subject: args.subject,
        html: args.html,
        text: args.text
      })
    });

    if (!res.ok) {
      const text = await res.text();
      reportError(new Error(`Resend API error (${res.status}): ${text}`), { route: "email:send" });
      return null;
    }

    const data = await res.json();
    return { id: data.id };
  } catch (err) {
    reportError(err, { route: "email:send" });
    return null;
  }
}