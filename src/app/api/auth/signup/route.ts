// src/app/api/auth/signup/route.ts

import { NextRequest } from "next/server";
import { signup } from "@/server/auth-service";
import { signupSchema, firstIssue } from "@/server/validation";
import { rateLimit } from "@/server/ratelimit";
import { attachDevBox, clientIp, fail, json, ok, readBody, readDevBox, sameOrigin, serverError } from "@/server/http";
import { newToken } from "@/server/crypto";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return fail("Blocked cross-site request.", 403, "csrf");
  
  const ip = clientIp(req);
  const limit = await rateLimit("signup", ip);
  if (!limit.ok) return fail(`Too many signups from this connection. Try again in ${limit.retryAfter}s.`, 429, "rate");

  const body = await readBody(req);
  
  // 1. Verify Cloudflare Turnstile Token
  const turnstileToken = (body as any).turnstileToken;
  if (!turnstileToken) {
    return fail("CAPTCHA verification failed. Please complete the challenge.", 400, "captcha");
  }

  const turnstileRes = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      secret: process.env.CLOUDFLARE_TURNSTILE_SECRET_KEY,
      response: turnstileToken,
      remoteip: ip,
      action: "signup", // Prevents token replay from other pages
    }),
  });
  
  const turnstileData = await turnstileRes.json();
  if (!turnstileData.success) {
    console.error("[Signup] Turnstile failed:", turnstileData["error-codes"]);
    return fail("CAPTCHA verification failed. Please try again.", 403, "captcha");
  }

  // 2. Proceed with validation and signup ONLY if CAPTCHA passes
  const parsed = signupSchema.safeParse(body);
  if (!parsed.success) return fail(firstIssue(parsed.error), 400, "validation");

  // 3. Block known disposable email domains
  const disposableDomains = new Set([
    "mailinator.com", "temp-mail.org", "guerrillamail.com", "10minutemail.com", 
    "yopmail.com", "throwawaymail.com", "tempmail.net", "sharklasers.com"
  ]);
  const emailDomain = parsed.data.email.split("@")[1]?.toLowerCase();
  if (emailDomain && disposableDomains.has(emailDomain)) {
    return fail("Please use a permanent email address.", 400, "disposable_email");
  }

  const boxId = readDevBox(req) ?? newToken();
  try {
    const res = await signup(parsed.data.name, parsed.data.email, parsed.data.password, ip, boxId);
    return res.ok ? attachDevBox(ok({ user: res.user }), boxId) : json(res, 400);
  } catch (err) {
    return serverError(err, "Signup failed.");
  }
}