import Link from "next/link";
import { Flame, Clock, Users } from "lucide-react";
import { coverUrl } from "@/lib/covers";
import s from "./challenge-banner.module.css";

export interface ChallengeData {
  id: string;
  title: string;
  prompt: string;
  background: string | null;
  coverSeed: string;
  coverPalette: number;
  startsAt: string;
  endsAt: string;
  entries: {
    id: string; trackId: string; title: string;
    coverSeed: string; coverPalette: number;
    artist: string; handle: string;
    plays: number; likes: number;
  }[];
}

function Countdown({ endsAt }: { endsAt: string }) {
  return (
    <span className={s.countdown} data-ends={endsAt}>
      <Clock size={13} />
      <span className={s.countdownText}>loading…</span>
    </span>
  );
}

export default function ChallengeBanner({ challenge }: { challenge: ChallengeData }) {
  const top3 = challenge.entries.slice(0, 3);
  const totalEntries = challenge.entries.length;

  return (
    <section className={s.wrap} aria-label="Weekly challenge">
      <div className={s.inner}>
        <div className={s.left}>
          <span className={s.eyebrow}><Flame size={13} /> This week&apos;s challenge</span>
          <h2 className={s.title}>{challenge.title}</h2>
          <p className={s.prompt}>{challenge.prompt}</p>
          {challenge.background && <p className={s.bg}>{challenge.background}</p>}

          <div className={s.meta}>
            <Countdown endsAt={challenge.endsAt} />
            <span className={s.entries}><Users size={13} /> {totalEntries} entr{totalEntries === 1 ? "y" : "ies"}</span>
          </div>

          <div className={s.actions}>
            <Link href={`/create?challenge=${challenge.id}&prompt=${encodeURIComponent(challenge.prompt.slice(0, 400))}`} className={s.cta}>
              Enter the challenge →
            </Link>
            <Link href={`/challenges/${challenge.id}`} className={s.secondary}>See all entries</Link>
          </div>
        </div>

        <div className={s.right}>
          <div className={s.podium}>
            {top3.length === 0 ? (
              <div className={s.empty}>
                <Flame size={26} />
                <span>Be the first to enter</span>
              </div>
            ) : top3.map((e, i) => (
              <Link key={e.id} href={`/track/${e.trackId}`} className={`${s.podiumCard} ${s[`g${i + 1}`]}`}>
                <img src={coverUrl(e.coverSeed, e.coverPalette)} alt="" />
                <span className={s.podiumRank}>{i === 0 ? "🥇" : i === 1 ? "🥈" : "🥉"}</span>
                <span className={s.podiumTitle}>{e.title}</span>
                <span className={s.podiumArtist}>{e.artist}</span>
              </Link>
            ))}
          </div>
        </div>
      </div>
      <script dangerouslySetInnerHTML={{ __html: `
        (function(){
          function tick(){
            document.querySelectorAll('[data-ends]').forEach(function(el){
              var end = new Date(el.getAttribute('data-ends')).getTime();
              var diff = end - Date.now();
              var text = el.querySelector('span');
              if (!text) return;
              if (diff <= 0) { text.textContent = 'ended'; return; }
              var d = Math.floor(diff / 86400000);
              var h = Math.floor((diff % 86400000) / 3600000);
              var m = Math.floor((diff % 3600000) / 60000);
              text.textContent = (d > 0 ? d + 'd ' : '') + h + 'h ' + m + 'm left';
            });
          }
          tick(); setInterval(tick, 30000);
        })();
      `}} />
    </section>
  );
}