// src/app/api/admin/analytics/digest/route.ts

import { NextRequest } from "next/server";
import { fail, ok, serverError } from "@/server/http";
import { generateDigest } from "@/server/analytics/digest";
import { renderDigestEmail } from "@/server/email/digest-template";
import { sendEmail } from "@/server/email/resend";

export const dynamic = "force-dynamic";

/**
 * POST /api/admin/analytics/digest
 *
 * Triggers the weekly digest email.
 *
 * Auth: either admin session OR CRON_SECRET header (for scheduled runs).
 *
 * Body (optional):
 *   { "days": 7, "recipient": "admin@example.com" }
 */
export async function POST(req: NextRequest) {
  try {
    // Auth: admin session OR cron secret
    const cronSecret = req.headers.get("authorization");
    const expectedSecret = process.env.CRON_SECRET;
    const isCron = expectedSecret && cronSecret === `Bearer ${expectedSecret}`;

    if (!isCron) {
      // Fall back to admin session check
      const { resolveSession } = await import("@/server/session");
      const { readSessionToken } = await import("@/server/http");
      const { adminIdentity } = await import("@/server/store/admin");
      const viewer = await resolveSession(readSessionToken(req));
      const { profile } = await adminIdentity(viewer?.id ?? null);
      if (!profile) return fail("Admin access required.", 403, "forbidden");
    }

    const body = await req.json().catch(() => ({}));
    const days = Number(body.days) || 7;
    const recipient = body.recipient || process.env.DIGEST_RECIPIENT;

    if (!recipient) {
      return fail("No recipient configured. Set DIGEST_RECIPIENT in .env.local", 400, "validation");
    }

    // Generate digest data
    const data = await generateDigest(days);

    // Render email
    const { html, text } = renderDigestEmail(data);

    // Send email
    const result = await sendEmail({
      to: recipient,
      subject: `Weekly Insights · ${data.period.days} days in review`,
      html,
      text
    });

    return ok({
      sent: true,
      recipient,
      days,
      insightsCount: data.insights.length,
      messageId: result?.id ?? null
    });
  } catch (err) {
    return serverError(err, "Could not send digest.");
  }
}

/** GET for testing — returns the digest data without sending. */
export async function GET(req: NextRequest) {
  try {
    const { resolveSession } = await import("@/server/session");
    const { readSessionToken } = await import("@/server/http");
    const { adminIdentity } = await import("@/server/store/admin");
    const viewer = await resolveSession(readSessionToken(req));
    const { profile } = await adminIdentity(viewer?.id ?? null);
    if (!profile) return fail("Admin access required.", 403, "forbidden");

    const days = Number(req.nextUrl.searchParams.get("days")) || 7;
    const data = await generateDigest(days);
    return ok(data);
  } catch (err) {
    return serverError(err, "Could not generate digest preview.");
  }
}