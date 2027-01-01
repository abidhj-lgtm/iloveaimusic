// src/components/home/creators-strip.tsx

import Link from "next/link";
import { Users, BadgeCheck, Star } from "lucide-react";
import { avatarUrl } from "@/lib/covers";
import { formatCount } from "@/lib/utils";
import s from "./home-sections.module.css";
import { FollowButton } from "@/components/follow-button";

export interface CreatorCard {
  id: string;
  name: string;
  handle: string;
  palette: number;
  verified: boolean;
  official: boolean;
  tracks: number;
  plays: number;
  tags: string[];
}

export default function CreatorsStrip({ creators }: { creators: CreatorCard[] }) {
  if (!creators.length) return null;

  return (
    <section className={s.section} aria-label="Creators">
      <div className={s.head}>
        <h2 className={s.title}><span className={s.titleIco}><Users size={16} /></span>The people behind the sound</h2>
        <span className={s.note}>{creators.length} creator{creators.length === 1 ? "" : "s"} publishing</span>
      </div>

      <div className={s.creatorGrid}>
        {creators.map((c) => (
          <Link key={c.id} href={`/profile/${c.handle}`} className={s.cCard}>
            <span className={s.ring}>
              <img className={s.cAvatar} src={avatarUrl(c.name, c.palette)} alt="" />
            </span>
            <span className={s.cName}>
              {c.name}
              {c.verified && <BadgeCheck size={13} className={s.badge} />}
              {c.official && <Star size={12} className={s.badge} fill="currentColor" />}
            </span>
            <span className={s.cHandle}>@{c.handle}</span>
            <span className={s.cStats}>
              <b>{c.tracks}</b> track{c.tracks === 1 ? "" : "s"} · <b>{formatCount(c.plays)}</b> plays
            </span>
            {c.tags.length > 0 && (
              <span className={s.cTags}>
                {c.tags.map((t) => <i key={t} className={s.tag}>{t}</i>)}
              </span>
            )}
          <div className={s.cFollow}>
            <FollowButton targetId={c.id} size="sm" />
          </div>
          </Link>
        ))}
      </div>
    </section>
  );
}