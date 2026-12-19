// src/app/api/admin/digest/trigger/route.ts

import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { adminIdentity } from "@/server/store/admin";
import { SUPABASE_URL, SUPABASE_KEY } from "@/server/env";
import { Resend } from "resend";

export const dynamic = "force-dynamic";

const rest = () => `${SUPABASE_URL.replace(/\/+$/, "")}/rest/v1`;
const H = {
  apikey: SUPABASE_KEY,
  Authorization: `Bearer ${SUPABASE_KEY}`,
  Accept: "application/json",
  "Content-Type": "application/json"
};

export async function POST() {
  const session = (await cookies()).get("session")?.value ?? null;
  const { role } = await adminIdentity(session);
  if (role !== "admin") return NextResponse.json({ ok: false, error: "admin only" }, { status: 403 });

  const resendKey = process.env.RESEND_API_KEY;
  const fromEmail = process.env.RESEND_FROM ?? "I Love AI Music <noreply@iloveaimusic.com>";

  if (!resendKey) return NextResponse.json({ ok: false, error: "RESEND_API_KEY not set" }, { status: 500 });
  const resend = new Resend(resendKey);

  try {
    // Get subscribers
    const subRes = await fetch(`${rest()}/rpc/get_digest_subscribers`, {
      method: "POST", headers: H, body: "{}", cache: "no-store"
    });
    const subs: any[] = subRes.ok ? await subRes.json() : [];
    if (!subs.length) return NextResponse.json({ ok: true, sent: 0, message: "No subscribers." });

    // Build digest content
    const now = new Date();
    const weekAgo = new Date(now.getTime() - 7 * 86_400_000);

    // Top tracks this week
    const tracksRes = await fetch(`${rest()}/rpc/get_weekly_pulse`, {
      method: "POST", headers: H, body: JSON.stringify({ p_limit: 5 }), cache: "no-store"
    });
    const topTracks: any[] = tracksRes.ok ? await tracksRes.json() : [];

    // Active challenge
    const challengeRes = await fetch(`${rest()}/rpc/get_active_challenge`, {
      method: "POST", headers: H, body: "{}", cache: "no-store"
    });
    const challenges: any[] = challengeRes.ok ? await challengeRes.json() : [];
    const challenge = challenges[0];

    // New creators this week
    const creatorsRes = await fetch(
      `${rest()}/profiles?role=eq.user&created_at=gte.${weekAgo.toISOString()}&select=id,name,handle&order=created_at.desc&limit=5`,
      { headers: H, cache: "no-store" }
    );
    const newCreators: any[] = creatorsRes.ok ? await creatorsRes.json() : [];

    const html = buildDigestHtml({ topTracks, challenge, newCreators, weekStart: weekAgo, weekEnd: now });
    const text = buildDigestText({ topTracks, challenge, newCreators });

    let sent = 0;
    const batchSize = 50;
    for (let i = 0; i < subs.length; i += batchSize) {
      const batch = subs.slice(i, i + batchSize);
      const emails = batch.map((s) => s.email).filter(Boolean);
      if (!emails.length) continue;

      try {
        await resend.emails.send({
          from: fromEmail,
          to: emails,
          subject: `This week on I Love AI Music · ${now.toLocaleDateString("en-US", { month: "short", day: "numeric" })}`,
          html, text
        });
        sent += emails.length;
      } catch (e) {
        console.error("[digest] batch failed:", e);
      }
    }

    // Mark last_digest_at
    const ids = subs.map((s) => s.id);
    if (ids.length) {
      await fetch(`${rest()}/profiles?id=in.(${ids.map((i) => `"${i}"`).join(",")})`, {
        method: "PATCH", headers: { ...H, Prefer: "return=minimal" },
        body: JSON.stringify({ last_digest_at: now.toISOString() }),
        cache: "no-store"
      });
    }

    return NextResponse.json({ ok: true, sent, total: subs.length });
  } catch (e: any) {
    return NextResponse.json({ ok: false, error: e?.message ?? "digest failed" }, { status: 500 });
  }
}

function buildDigestHtml({ topTracks, challenge, newCreators, weekStart, weekEnd }: any): string {
  const trackRows = topTracks.length
    ? topTracks.map((t: any, i: number) => `
      <tr>
        <td style="padding:8px 0;font-weight:700;">${i + 1}.</td>
        <td style="padding:8px 0;"><strong>${escapeHtml(t.title)}</strong><br/><span style="color:#666;font-size:13px;">${escapeHtml(t.artist_name)} · ${Number(t.views ?? 0).toLocaleString()} plays</span></td>
      </tr>
    `).join("")
    : `<tr><td style="padding:12px 0;color:#666;">Nothing trending this week yet.</td></tr>`;

  const creatorRows = newCreators.length
    ? newCreators.map((c: any) => `<li style="margin-bottom:6px;"><strong>${escapeHtml(c.name)}</strong> · @${escapeHtml(c.handle)}</li>`).join("")
    : `<li style="color:#666;">No new creators this week.</li>`;

  const challengeBlock = challenge ? `
    <h2 style="margin:32px 0 12px;font-size:18px;">🔥 This week's challenge</h2>
    <div style="background:#faf5ff;border-left:3px solid #8b5cf6;padding:14px;border-radius:8px;">
      <strong style="font-size:15px;">${escapeHtml(challenge.title)}</strong>
      <p style="margin:8px 0 0;color:#444;font-size:14px;line-height:1.5;">${escapeHtml(challenge.prompt)}</p>
      <a href="https://iloveaimusic.com/create?challenge=${challenge.id}" style="display:inline-block;margin-top:12px;padding:8px 16px;background:#8b5cf6;color:#fff;text-decoration:none;border-radius:99px;font-weight:700;font-size:13px;">Enter the challenge →</a>
    </div>
  ` : "";

  return `
<!DOCTYPE html><html><body style="margin:0;padding:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;background:#f5f3ff;">
<div style="max-width:600px;margin:0 auto;background:#fff;padding:32px;">
  <h1 style="margin:0 0 8px;font-size:24px;color:#0f0a1f;">This week on I Love AI Music</h1>
  <p style="margin:0 0 24px;color:#666;font-size:13px;">${weekStart.toLocaleDateString()} – ${weekEnd.toLocaleDateString()}</p>

  <h2 style="margin:0 0 12px;font-size:18px;">🏆 Top 5 tracks</h2>
  <table style="width:100%;border-collapse:collapse;">${trackRows}</table>

  ${challengeBlock}

  <h2 style="margin:32px 0 12px;font-size:18px;">✨ New creators</h2>
  <ul style="margin:0;padding-left:20px;">${creatorRows}</ul>

  <div style="margin-top:32px;padding:20px;background:#f5f3ff;border-radius:12px;text-align:center;">
    <a href="https://iloveaimusic.com" style="display:inline-block;padding:10px 24px;background:linear-gradient(135deg,#8b5cf6,#ec4899);color:#fff;text-decoration:none;border-radius:99px;font-weight:700;">Visit the studio →</a>
  </div>

  <p style="margin:24px 0 0;font-size:11px;color:#999;text-align:center;">
    You're receiving this because you're subscribed to the weekly digest.<br/>
    <a href="https://iloveaimusic.com/settings" style="color:#8b5cf6;">Unsubscribe</a>
  </p>
</div>
</body></html>`;
}

function buildDigestText({ topTracks, challenge, newCreators }: any): string {
  let text = "This week on I Love AI Music\n\n";
  text += "TOP 5 TRACKS\n";
  if (topTracks.length) {
    topTracks.forEach((t: any, i: number) => {
      text += `${i + 1}. ${t.title} by ${t.artist_name} · ${Number(t.views ?? 0).toLocaleString()} plays\n`;
    });
  } else text += "Nothing trending yet.\n";

  if (challenge) {
    text += `\nTHIS WEEK'S CHALLENGE\n${challenge.title}\n${challenge.prompt}\nEnter: https://iloveaimusic.com/create?challenge=${challenge.id}\n`;
  }

  text += "\nNEW CREATORS\n";
  if (newCreators.length) {
    newCreators.forEach((c: any) => { text += `· ${c.name} (@${c.handle})\n`; });
  } else text += "No new creators this week.\n";

  text += "\nVisit the studio: https://iloveaimusic.com\n";
  return text;
}

function escapeHtml(s: string): string {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
}