import { Shield, BadgeCheck, Users } from "lucide-react";
import s from "./home-sections.module.css";

const PILLARS = [
  { icon: <BadgeCheck size={16} />, title: "The tool is declared", body: "Every track names the AI that made it — no guessing, no hidden pipelines." },
  { icon: <Shield size={16} />, title: "The licence is stated", body: "Creators publish under terms they choose, shown on the track itself." },
  { icon: <Users size={16} />, title: "The human part is credited", body: "Prompts, lyrics, arrangement and edits are attributed to a person." }
];

export default function TrustStrip() {
  return (
    <section className={s.trustWrap} aria-label="How provenance works here">
      <h2 className={s.trustHead}>AI music with its receipts</h2>
      <div className={s.trustGrid}>
        {PILLARS.map((p) => (
          <div key={p.title} className={s.trustItem}>
            <span className={s.trustIco}>{p.icon}</span>
            <div>
              <h3 className={s.trustTitle}>{p.title}</h3>
              <p className={s.trustBody}>{p.body}</p>
            </div>
          </div>
        ))}
      </div>
      <p className={s.trustNote}>
        Spotted something that shouldn&apos;t be here? Every track and comment has a report button — staff review the queue daily.
      </p>
    </section>
  );
}