// src/components/home/recipe-rail.tsx

import Link from "next/link";
import { Wand2, ArrowRight } from "lucide-react";
import { trackSlug } from "@/lib/slugs";
import { coverUrl } from "@/lib/covers";
import { PlayButton } from "@/components/play-button";
import { CopyButton } from "@/components/ui";
import s from "./home-sections.module.css";

export interface RecipeItem {
  id: string;
  title: string;
  artist: string;
  handle: string;
  coverSeed: string;
  coverPalette: number;
  prompt: string;
}

/** The section no competitor has: the prompt is the hero, not the metadata. */
export default function RecipeRail({ items }: { items: RecipeItem[] }) {
  if (!items.length) return null;
  const ids = items.map((i) => i.id);

  return (
    <section className={s.section} aria-label="Prompts you can reuse">
      <div className={s.head}>
        <h2 className={s.title}><span className={s.titleIco}><Wand2 size={16} /></span>Steal these prompts</h2>
        <span className={s.note}>Play it · copy it · make your own</span>
      </div>
      <p className={s.sub}>Every track here declares the words that made it. Take them.</p>

      <div className={s.recipeGrid}>
        {items.map((t) => (
          <article key={t.id} className={s.recipeCard}>
            <div className={s.rTop}>
              <Link href={`/${t.handle}/${trackSlug(t.title)}`} className={s.rThumb} aria-label={`Open ${t.title}`}>
                <img src={coverUrl(t.coverSeed, t.coverPalette)} alt="" />
              </Link>
              <div className={s.rMeta}>
                <Link href={`/${t.handle}/${trackSlug(t.title)}`} className={s.rTitle}>{t.title}</Link>
                <Link href={`/profile/${t.handle}`} className={s.rArtist}>{t.artist}</Link>
              </div>
              <PlayButton trackId={t.id} queue={ids} size="sm" title={t.title} />
            </div>

            <p className={s.rPrompt}>{t.prompt}</p>

            <div className={s.rActs}>
              <CopyButton text={t.prompt} label="Copy prompt" />
              <Link className={s.remix} href={`/create?prompt=${encodeURIComponent(t.prompt.slice(0, 400))}`}>
                Remix this <ArrowRight size={13} />
              </Link>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}