import type { Insight } from "./digest-types";

interface DigestData {
  period: { from: string; to: string; days: number };
  summary: {
    total_views: { current: number; previous: number; changePct: number };
    unique_visitors: { current: number; previous: number; changePct: number };
    new_visitors: { current: number; previous: number; changePct: number };
  };
  insights: Insight[];
  topGrowing: { track_id: string; title: string; artist_name: string; current_views: number; growth_pct: number }[];
  referrers: { source: string; views: number; unique_visitors: number }[];
  countries: { country: string; views: number }[];
}

const fmt = (n: number) => n.toLocaleString();
const pct = (n: number) => {
  if (n === 0) return { label: "—", color: "#a99ec9" };
  const sign = n > 0 ? "+" : "";
  const color = n > 10 ? "#a3e635" : n < -10 ? "#fb7185" : "#a99ec9";
  return { label: `${sign}${n.toFixed(1)}%`, color };
};

const insightColors: Record<string, { bg: string; border: string; dot: string; title: string }> = {
  success: { bg: "rgba(163,230,53,.08)", border: "rgba(163,230,53,.32)", dot: "#a3e635", title: "#bef264" },
  warning: { bg: "rgba(251,191,36,.08)", border: "rgba(251,191,36,.32)", dot: "#fbbf24", title: "#fcd34d" },
  danger:  { bg: "rgba(251,113,133,.08)", border: "rgba(251,113,133,.32)", dot: "#fb7185", title: "#fda4af" },
  info:    { bg: "rgba(34,211,238,.08)", border: "rgba(34,211,238,.32)", dot: "#22d3ee", title: "#67e8f9" }
};

function flagEmoji(code: string): string {
  if (!code || code.length !== 2) return "🌍";
  const base = 127397;
  return String.fromCodePoint(...code.toUpperCase().split("").map((c) => c.charCodeAt(0) + base));
}

export function renderDigestEmail(data: DigestData): { html: string; text: string } {
  const { period, summary, insights, topGrowing, referrers, countries } = data;
  const fromDate = new Date(period.from).toLocaleDateString("en", { month: "short", day: "numeric" });
  const toDate = new Date(period.to).toLocaleDateString("en", { month: "short", day: "numeric", year: "numeric" });

  // ── HTML email ──
  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Weekly Insights · I Love AI Music</title>
</head>
<body style="margin:0;padding:0;background:#06040d;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#f3eeff;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#06040d;padding:30px 0;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#0f0a1c;border:1px solid #2c2447;border-radius:16px;overflow:hidden;">
          
          <!-- Header -->
          <tr>
            <td style="padding:32px 32px 24px;background:linear-gradient(135deg,rgba(139,92,246,.18),rgba(236,72,153,.08));border-bottom:1px solid #2c2447;">
              <div style="font-size:11px;font-weight:800;letter-spacing:.22em;text-transform:uppercase;color:#fbbf24;margin-bottom:8px;">Weekly Insights</div>
              <h1 style="margin:0 0 8px;font-size:26px;font-weight:800;letter-spacing:-.03em;line-height:1.1;">
                Your week in review
              </h1>
              <p style="margin:0;font-size:13px;color:#a99ec9;">
                ${fromDate} → ${toDate} · ${period.days} days
              </p>
            </td>
          </tr>

          <!-- Key Metrics -->
          <tr>
            <td style="padding:24px 32px;border-bottom:1px solid #2c2447;">
              <div style="font-size:10px;font-weight:800;letter-spacing:.16em;text-transform:uppercase;color:#7a6f9c;margin-bottom:14px;">Key metrics</div>
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td width="33%" style="padding:12px;background:#130f22;border:1px solid #2c2447;border-radius:10px;text-align:center;">
                    <div style="font-size:10px;color:#a99ec9;margin-bottom:4px;">Total views</div>
                    <div style="font-size:22px;font-weight:800;color:#c4b5fd;">${fmt(summary.total_views.current)}</div>
                    <div style="font-size:11px;font-weight:700;color:${pct(summary.total_views.changePct).color};margin-top:3px;">
                      ${pct(summary.total_views.changePct).label}
                    </div>
                  </td>
                  <td width="2%"></td>
                  <td width="33%" style="padding:12px;background:#130f22;border:1px solid #2c2447;border-radius:10px;text-align:center;">
                    <div style="font-size:10px;color:#a99ec9;margin-bottom:4px;">Unique visitors</div>
                    <div style="font-size:22px;font-weight:800;color:#67e8f9;">${fmt(summary.unique_visitors.current)}</div>
                    <div style="font-size:11px;font-weight:700;color:${pct(summary.unique_visitors.changePct).color};margin-top:3px;">
                      ${pct(summary.unique_visitors.changePct).label}
                    </div>
                  </td>
                  <td width="2%"></td>
                  <td width="33%" style="padding:12px;background:#130f22;border:1px solid #2c2447;border-radius:10px;text-align:center;">
                    <div style="font-size:10px;color:#a99ec9;margin-bottom:4px;">New visitors</div>
                    <div style="font-size:22px;font-weight:800;color:#bef264;">${fmt(summary.new_visitors.current)}</div>
                    <div style="font-size:11px;font-weight:700;color:${pct(summary.new_visitors.changePct).color};margin-top:3px;">
                      ${pct(summary.new_visitors.changePct).label}
                    </div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          ${insights.length > 0 ? `
          <!-- Automated Insights -->
          <tr>
            <td style="padding:24px 32px;border-bottom:1px solid #2c2447;">
              <div style="font-size:10px;font-weight:800;letter-spacing:.16em;text-transform:uppercase;color:#7a6f9c;margin-bottom:14px;">
                ✨ ${insights.length} signal${insights.length === 1 ? "" : "s"} this week
              </div>
              ${insights.slice(0, 4).map((ins) => {
                const c = insightColors[ins.kind] || insightColors.info;
                return `
                <div style="padding:14px;background:${c.bg};border:1px solid ${c.border};border-radius:10px;margin-bottom:8px;">
                  <div style="display:flex;align-items:center;gap:8px;margin-bottom:5px;">
                    <span style="width:8px;height:8px;border-radius:50%;background:${c.dot};box-shadow:0 0 8px ${c.dot};"></span>
                    <strong style="font-size:13px;color:${c.title};">${ins.title}</strong>
                  </div>
                  <p style="margin:0;font-size:12px;line-height:1.55;color:#a99ec9;">${ins.detail}</p>
                </div>
                `;
              }).join("")}
            </td>
          </tr>
          ` : ""}

          ${topGrowing.length > 0 ? `
          <!-- Top Growing Tracks -->
          <tr>
            <td style="padding:24px 32px;border-bottom:1px solid #2c2447;">
              <div style="font-size:10px;font-weight:800;letter-spacing:.16em;text-transform:uppercase;color:#7a6f9c;margin-bottom:14px;">🚀 Top growing tracks</div>
              ${topGrowing.slice(0, 3).map((t, i) => `
              <div style="display:flex;align-items:center;gap:12px;padding:10px;background:#130f22;border:1px solid #2c2447;border-radius:10px;margin-bottom:6px;">
                <span style="font-size:14px;font-weight:800;color:#7a6f9c;width:20px;">${i + 1}</span>
                <div style="flex:1;min-width:0;">
                  <div style="font-size:13px;font-weight:700;color:#f3eeff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${t.title}</div>
                  <div style="font-size:11px;color:#a99ec9;">${t.artist_name} · ${fmt(t.current_views)} views</div>
                </div>
                <span style="padding:3px 9px;border-radius:99px;background:rgba(163,230,53,.18);color:#bef264;font-size:11px;font-weight:800;border:1px solid rgba(163,230,53,.35);">
                  ↑ ${Number(t.growth_pct).toFixed(0)}%
                </span>
              </div>
              `).join("")}
            </td>
          </tr>
          ` : ""}

          ${referrers.length > 0 ? `
          <!-- Acquisition Channels -->
          <tr>
            <td style="padding:24px 32px;border-bottom:1px solid #2c2447;">
              <div style="font-size:10px;font-weight:800;letter-spacing:.16em;text-transform:uppercase;color:#7a6f9c;margin-bottom:14px;">🔗 Top traffic sources</div>
              ${referrers.slice(0, 3).map((r) => {
                const total = referrers.reduce((a, x) => a + x.views, 0);
                const share = total > 0 ? ((r.views / total) * 100).toFixed(1) : "0";
                return `
                <div style="display:flex;align-items:center;gap:12px;margin-bottom:10px;">
                  <div style="flex:1;min-width:0;">
                    <div style="font-size:12px;font-weight:700;color:#f3eeff;">${r.source}</div>
                    <div style="font-size:10px;color:#7a6f9c;">${fmt(r.views)} views · ${fmt(r.unique_visitors)} unique</div>
                  </div>
                  <span style="font-size:12px;font-weight:800;color:#c4b5fd;">${share}%</span>
                </div>
                `;
              }).join("")}
            </td>
          </tr>
          ` : ""}

          ${countries.length > 0 ? `
          <!-- Geographic Reach -->
          <tr>
            <td style="padding:24px 32px;border-bottom:1px solid #2c2447;">
              <div style="font-size:10px;font-weight:800;letter-spacing:.16em;text-transform:uppercase;color:#7a6f9c;margin-bottom:14px;">🌍 Top countries</div>
              <div style="display:flex;flex-wrap:wrap;gap:8px;">
                ${countries.slice(0, 6).map((c) => `
                <span style="display:inline-flex;align-items:center;gap:6px;padding:6px 12px;background:#130f22;border:1px solid #2c2447;border-radius:99px;font-size:12px;">
                  <span style="font-size:16px;">${flagEmoji(c.country)}</span>
                  <strong style="color:#f3eeff;">${c.country}</strong>
                  <span style="color:#7a6f9c;">${fmt(c.views)}</span>
                </span>
                `).join("")}
              </div>
            </td>
          </tr>
          ` : ""}

          <!-- CTA -->
          <tr>
            <td style="padding:24px 32px;text-align:center;">
              <a href="https://iloveaimusic.com/admin?tab=insights" style="display:inline-block;padding:12px 28px;background:linear-gradient(100deg,#8b5cf6,#ec4899);color:#fff;text-decoration:none;border-radius:11px;font-size:13px;font-weight:700;box-shadow:0 6px 20px rgba(139,92,246,.34);">
                Open full insights dashboard →
              </a>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding:20px 32px;background:#0a0714;border-top:1px solid #2c2447;text-align:center;">
              <p style="margin:0;font-size:11px;color:#7a6f9c;line-height:1.6;">
                This digest was sent to you because you're an admin of I Love AI Music.<br>
                It covers ${fromDate} → ${toDate}. Next digest arrives Monday morning.
              </p>
            </td>
          </tr>
          
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  // ── Plain text fallback ──
  const text = [
    `WEEKLY INSIGHTS · I Love AI Music`,
    `${fromDate} → ${toDate} · ${period.days} days`,
    ``,
    `KEY METRICS`,
    `  Total views:      ${fmt(summary.total_views.current)} (${pct(summary.total_views.changePct).label})`,
    `  Unique visitors:  ${fmt(summary.unique_visitors.current)} (${pct(summary.unique_visitors.changePct).label})`,
    `  New visitors:     ${fmt(summary.new_visitors.current)} (${pct(summary.new_visitors.changePct).label})`,
    ``,
    insights.length > 0 ? [
      `SIGNALS THIS WEEK`,
      ...insights.slice(0, 4).map((i) => `  • ${i.title}: ${i.detail}`),
      ``
    ].join("\n") : "",
    topGrowing.length > 0 ? [
      `TOP GROWING TRACKS`,
      ...topGrowing.slice(0, 3).map((t, i) => `  ${i + 1}. ${t.title} by ${t.artist_name} — ${fmt(t.current_views)} views (↑${Number(t.growth_pct).toFixed(0)}%)`),
      ``
    ].join("\n") : "",
    `Open the full dashboard: https://iloveaimusic.com/admin?tab=insights`,
    ``
  ].filter(Boolean).join("\n");

  return { html, text };
}