import Link from "next/link";
import { TrendingUp } from "lucide-react";
import { coverUrl } from "@/lib/covers";
import { formatCount } from "@/lib/utils";
import { PlayButton } from "@/components/play-button";
import s from "./home-sections.module.css";

export interface PulseRow {
  id: string;
  title: string;
  coverSeed: string;
  coverPalette: number;
  artist: string;
  handle: string;
  views: number;
  prevViews: number | null;
}

export default function WeeklyPulse({ rows, mode }: { rows: PulseRow[]; mode: "weekly" | "all-time" }) {
  if (!rows.length) return null;
  const max = Math.max(...rows.map((r) => r.views), 1);
  const ids = rows.map((r) => r.id);
  const weekly = mode === "weekly";

  return (
    <section className={s.section} aria-label="Most played">
      <div className={s.head}>
        <h2 className={s.title}><span className={s.titleIco}><TrendingUp size={16} /></span>{weekly ? "This week's pulse" : "Most played"}</h2>
        <span className={s.note}>{weekly ? "plays in the last 7 days · resets weekly" : "all-time plays across the live catalog"}</span>
      </div>

      <ol className={s.weekList}>
        {rows.map((r, i) => {
          let move: { cls: string; text: string } | null = null;
          if (weekly && r.prevViews != null) {
            if (r.prevViews === 0) move = { cls: s.isNew, text: "New" };
            else {
              const pct = Math.round(((r.views - r.prevViews) / r.prevViews) * 100);
              move = pct > 0 ? { cls: s.up, text: `↑ ${pct}%` }
                : pct < 0 ? { cls: s.down, text: `↓ ${Math.abs(pct)}%` }
                : { cls: s.flat, text: "◆ steady" };
            }
          }
          return (
            <li key={r.id} className={s.weekRow}>
              <span className={`${s.rank}${i < 3 ? ` ${s[`g${i + 1}`]}` : ""}`}>{i + 1}</span>
              <Link href={`/track/${r.id}`} className={s.wCover} aria-label={`Open ${r.title}`}>
                <img src={coverUrl(r.coverSeed, r.coverPalette)} alt="" />
              </Link>
              <span className={s.wTxt}>
                <Link href={`/track/${r.id}`} className={s.wTitle}>{r.title}</Link>
                <Link href={`/profile/${r.handle}`} className={s.wArtist}>{r.artist}</Link>
              </span>
              <div className={s.wBar} aria-hidden><div className={s.wBarFill} style={{ width: `${(r.views / max) * 100}%` }} /></div>
              <span className={s.wNum}><b>{formatCount(r.views)}</b><em>plays</em></span>
              {move && <span className={`${s.move} ${move.cls}`}>{move.text}</span>}
              <PlayButton trackId={r.id} queue={ids} size="xs" title={r.title} />
            </li>
          );
        })}
      </ol>
    </section>
  );
}