import { publicCatalog, type CatalogEntry } from "@/server/content-service";
import { getRepo } from "@/server/store";
import { weeklyPulse } from "@/server/pulse";
import RecipeRail, { type RecipeItem } from "./recipe-rail";
import WeeklyPulse, { type PulseRow } from "./weekly-pulse";
import CreatorsStrip, { type CreatorCard } from "./creators-strip";
import TrustStrip from "./trust-strip";
import s from "./home-sections.module.css";
import ChallengeBanner, { type ChallengeData } from "./challenge-banner";

function hash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

const tagList = (prompt: string) =>
  prompt.split(",").map((x) => x.trim().toLowerCase()).filter((x) => x.length > 2 && x.length < 20);

  let challenge: ChallengeData | null = null;
  try {
    const base = (await import("@/server/env")).SUPABASE_URL.replace(/\/+$/, "");
    const key = (await import("@/server/env")).SUPABASE_KEY;
    const res = await fetch(`${base}/rest/v1/rpc/get_active_challenge`, {
      method: "POST",
      headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: "{}", cache: "no-store"
    });
    if (res.ok) {
      const rows = await res.json();
      const active = Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
      if (active) {
        const entRes = await fetch(`${base}/rest/v1/rpc/get_challenge_entries`, {
          method: "POST",
          headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
          body: JSON.stringify({ p_challenge_id: active.id }),
          cache: "no-store"
        });
        const ents = entRes.ok ? await entRes.json() : [];
        challenge = {
          id: active.id, title: active.title, prompt: active.prompt,
          background: active.background, coverSeed: active.cover_seed ?? active.id,
          coverPalette: Number(active.cover_palette ?? 0),
          startsAt: active.starts_at, endsAt: active.ends_at,
          entries: (ents as any[]).map((e) => ({
            id: e.entry_id, trackId: e.track_id, title: e.title,
            coverSeed: e.cover_seed, coverPalette: e.cover_palette,
            artist: e.artist_name, handle: e.artist_handle,
            plays: Number(e.plays ?? 0), likes: Number(e.likes ?? 0)
          }))
        };
      }
    }
  } catch { /* no active challenge */ }

/** Phase 4 · one catalog read + one profile read + one RPC, shared by every section. */
export default async function HomeSections() {
  let entries: CatalogEntry[] = [];
  let profiles: any[] = [];

  try { entries = (await publicCatalog(800)).entries ?? []; } catch { return null; }
  try { profiles = (await getRepo().listProfiles()) as any[]; } catch { profiles = []; }
  if (!entries.length) return null;

  /* ── recipes: deterministic daily pick, one per artist where possible ── */
  const day = Math.floor(Date.now() / 86_400_000);
  const withPrompt = entries.filter((e) => (e.stylePrompt ?? "").trim().length >= 30);
  const ranked = withPrompt
    .map((e) => ({ e, k: hash(`${e.id}:${day}`) }))
    .sort((a, b) => a.k - b.k);

  const picked: CatalogEntry[] = [];
  const usedArtist = new Set<string>();
  for (const { e } of ranked) {
    if (picked.length >= 3) break;
    if (usedArtist.has(e.artistHandle)) continue;
    usedArtist.add(e.artistHandle);
    picked.push(e);
  }
  for (const { e } of ranked) {
    if (picked.length >= 3) break;
    if (!picked.some((p) => p.id === e.id)) picked.push(e);
  }

  const recipes: RecipeItem[] = picked.map((e) => ({
    id: e.id, title: e.title, artist: e.artistName, handle: e.artistHandle,
    coverSeed: e.coverSeed, coverPalette: e.coverPalette, prompt: e.stylePrompt.trim()
  }));

  /* ── weekly pulse: real 7-day counts, honest all-time fallback ── */
  const rpc = await weeklyPulse(5);
  const weekly = !!rpc?.length;
  const pulse: PulseRow[] = weekly
    ? rpc!.map((r) => ({
        id: r.id, title: r.title, coverSeed: r.cover_seed, coverPalette: Number(r.cover_palette ?? 0),
        artist: r.artist_name, handle: r.artist_handle,
        views: Number(r.views ?? 0), prevViews: Number(r.prev_views ?? 0)
      }))
    : [...entries].sort((a, b) => b.plays - a.plays).slice(0, 5).map((e) => ({
        id: e.id, title: e.title, coverSeed: e.coverSeed, coverPalette: e.coverPalette,
        artist: e.artistName, handle: e.artistHandle, views: e.plays, prevViews: null
      }));

  /* ── creators: real publishing humans, staff and suspended excluded ── */
  const agg = new Map<string, { tracks: number; plays: number; tags: Map<string, number> }>();
  for (const e of entries) {
    const cur = agg.get(e.userId) ?? { tracks: 0, plays: 0, tags: new Map<string, number>() };
    cur.tracks += 1;
    cur.plays += e.plays;
    for (const t of tagList(e.stylePrompt ?? "")) cur.tags.set(t, (cur.tags.get(t) ?? 0) + 1);
    agg.set(e.userId, cur);
  }

  const creators: CreatorCard[] = profiles
    .filter((p) => String(p?.role ?? "user") === "user" && !p?.suspended_at)
    .map((p) => {
      const pub = String(p?.legacy_id ?? p?.id ?? "");
      const a = agg.get(pub);
      return {
        id: pub,
        name: String(p?.name ?? "Unnamed"),
        handle: String(p?.handle ?? "unknown"),
        palette: Number(p?.avatar_palette ?? 0),
        verified: !!p?.verified,
        official: !!p?.is_official,
        tracks: a?.tracks ?? 0,
        plays: a?.plays ?? 0,
        tags: [...(a?.tags ?? new Map<string, number>()).entries()].sort((x, y) => y[1] - x[1]).slice(0, 2).map(([t]) => t)
      };
    })
    .filter((c) => c.tracks > 0 && c.id)
    .sort((a, b) => b.plays - a.plays || b.tracks - a.tracks)
    .slice(0, 6);

  return (
    <div className={s.wrap}>
      {challenge && <ChallengeBanner challenge={challenge} />}
      <RecipeRail items={recipes} />
      <WeeklyPulse rows={pulse} mode={weekly ? "weekly" : "all-time"} />
      <CreatorsStrip creators={creators} />
      <TrustStrip />
    </div>
  );
}