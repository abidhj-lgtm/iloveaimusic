"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Search, X, Plus, Sparkles, Headphones, TrendingUp, Wand2, Music2, Play, Heart,
  MessageCircle, Flame, ArrowUp, SlidersHorizontal, Bookmark, LogIn
} from "lucide-react";
import { useStore, useToast } from "@/lib/store";
import { TrackCard, SkeletonCard, EmptyState } from "@/components/track-card";
import { Avatar, CopyButton } from "@/components/ui";
import { formatCount, timeAgo } from "@/lib/utils";
import { MoodChips } from "@/components/home/mood-chips";
import { FreshDropsRail } from "@/components/home/fresh-drops-rail";
import s from "./home-client.module.css";

type View = "all" | "upload" | "youtube" | "saved" | "liked" | "following";
type Sort = "new" | "old" | "liked" | "played";
const PAGE = 8;

export default function HomeClient() {
  const store = useStore();
  const toast = useToast();
  const router = useRouter();
  const params = useSearchParams();
  const { state, currentUser, likeCount, isFollowing, toggleFollow, userById, demoLogin } = store;

  const [q, setQ] = useState("");
  const [view, setView] = useState<View>("all");
  const [sort, setSort] = useState<Sort>("new");
  const [limit, setLimit] = useState(PAGE);
  const [loadingMore, setLoadingMore] = useState(false);
  const [showTop, setShowTop] = useState(false);
  const [availableTags, setAvailableTags] = useState<string[]>([]);
  const [apiResults, setApiResults] = useState<any[]>([]);
  const [isApiSearching, setIsApiSearching] = useState(false);
  const sentinel = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const highlightId = params.get("new");

  useEffect(() => {
    const v = params.get("view");
    if (v === "saved" || v === "liked" || v === "following" || v === "youtube" || v === "upload") setView(v);
    if (params.get("focus") === "search") setTimeout(() => searchRef.current?.focus(), 120);
    if (highlightId) { window.scrollTo({ top: 0 }); setView("all"); setQ(""); setSort("new"); }
    try {
      const saved = localStorage.getItem("ilistenai:view");
      if (saved && !v) { const p = JSON.parse(saved); if (p.view) setView(p.view); if (p.sort) setSort(p.sort); }
    } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    try { localStorage.setItem("ilistenai:view", JSON.stringify({ view, sort })); } catch { /* ignore */ }
  }, [view, sort]);

  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > 900);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    fetch("/api/tags", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => { if (data?.ok) setAvailableTags(data.tags ?? []); })
      .catch(() => {});
  }, []);

  const genre = params.get("genre") || "";
  const mood = params.get("mood") || "";

  useEffect(() => {
    if (q.trim() || genre) {
      setIsApiSearching(true);
      const searchParams = new URLSearchParams();
      if (q.trim()) searchParams.set("q", q.trim());
      if (genre) searchParams.set("genre", genre);
      searchParams.set("limit", "50");

      fetch(`/api/tracks?${searchParams.toString()}`, { cache: "no-store" })
        .then((res) => res.json())
        .then((data) => { if (data?.ok) setApiResults(data.items ?? []); })
        .catch(() => setApiResults([]))
        .finally(() => setIsApiSearching(false));
    } else {
      setApiResults([]);
      setIsApiSearching(false);
    }
  }, [q, genre]);

  const filtered = useMemo(() => {
    if (q.trim() || genre) return apiResults.map((item: any) => item.track);

    let list = [...state.tracks];

    /* Mood filtering runs locally, case-insensitive, across prompt + title + preset. */
    if (mood) {
      const m = mood.toLowerCase();
      if (m === "instrumental") {
        list = list.filter((t) => t.instrumental);
      } else {
        const alias: Record<string, string[]> = {
          lofi: ["lofi", "lo-fi", "lo fi"],
          chill: ["chill", "calm", "relax", "ambient", "downtempo"],
          energetic: ["energetic", "upbeat", "energy", "dance", "edm"],
          melancholic: ["melancholic", "sad", "melancholy", "emotional", "slow"],
          cinematic: ["cinematic", "epic", "orchestral", "film", "score"],
          focus: ["focus", "study", "concentration", "ambient", "instrumental"],
          workout: ["workout", "gym", "fitness", "hard", "trap", "drill"],
          dark: ["dark", "moody", "night", "phonk", "shadow"]
        };
        const words = alias[m] ?? [m];
        list = list.filter((t) => {
          const hay = `${t.stylePrompt ?? ""} ${t.title ?? ""} ${(t as any).preset ?? ""} ${t.background ?? ""}`.toLowerCase();
          return words.some((w) => hay.includes(w));
        });
      }
    }
    if (view === "upload") list = list.filter((t) => t.source === "upload" || t.source === "synth");
    if (view === "youtube") list = list.filter((t) => t.source === "youtube");
    if (view === "saved" && currentUser) list = list.filter((t) => state.saves.some((s) => s.userId === currentUser.id && s.trackId === t.id));
    if (view === "liked" && currentUser) list = list.filter((t) => state.likes.some((s) => s.userId === currentUser.id && s.trackId === t.id));
    if (view === "following" && currentUser) {
      const ids = state.follows.filter((f) => f.followerId === currentUser.id).map((f) => f.targetId);
      list = list.filter((t) => ids.includes(t.userId));
    }
    if (sort === "new") list.sort((a, b) => b.createdAt - a.createdAt);
    if (sort === "old") list.sort((a, b) => a.createdAt - b.createdAt);
    if (sort === "liked") list.sort((a, b) => likeCount(b) - likeCount(a));
    if (sort === "played") list.sort((a, b) => b.plays - a.plays);
    return list;
  }, [apiResults, state.tracks, state.saves, state.likes, state.follows, view, q, genre, mood, sort, currentUser, likeCount]);

  const visible = filtered.slice(0, limit);
  const queueIds = filtered.map((t) => t.id);
  const hasMore = limit < filtered.length;

  useEffect(() => { setLimit(PAGE); }, [q, view, sort, genre, mood]);

  useEffect(() => {
    if (!hasMore || !sentinel.current) return;
    const ob = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting && !loadingMore) {
        setLoadingMore(true);
        setTimeout(() => { setLimit((l) => l + PAGE); setLoadingMore(false); }, 420);
      }
    }, { rootMargin: "300px" });
    ob.observe(sentinel.current);
    return () => ob.disconnect();
  }, [hasMore, loadingMore, filtered.length]);

  const gatedView = (view === "saved" || view === "liked" || view === "following") && !currentUser;

  return (
    <div className={s.homePage}>
      <MoodChips availableTags={availableTags} />
      
      {!q && !genre && !mood && view === "all" && state.tracks.length > 0 && (
        <FreshDropsRail tracks={state.tracks.slice(0, 8)} />
      )}

      <div className={s.homeWrapper}>
        <div className={s.feedContainer}>
        <div className={s.feedHeader}>
          <div className={s.searchBox}>
            <Search size={17} />
            <input
              ref={searchRef} value={q} onChange={(e) => setQ(e.target.value)}
              placeholder="Search titles, artists, prompts…" aria-label="Search music"
            />
            {q && <button className={s.clearBtn} onClick={() => setQ("")} aria-label="Clear search"><X size={15} /></button>}
          </div>
          <div className={s.sortWrap}>
            <SlidersHorizontal size={14} />
            <select className={s.sortSelect} value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Sort feed">
              <option value="new">Newest first</option>
              <option value="old">Oldest first</option>
              <option value="liked">Most liked</option>
              <option value="played">Most played</option>
            </select>
          </div>
        </div>

        {(q || view !== "all" || genre || mood) && (
          <div className={s.resultLine}>
            <span>
              {isApiSearching ? "Searching…" : `${filtered.length} track${filtered.length === 1 ? "" : "s"} found`}
              {q ? ` for “${q}”` : ""}
            </span>
            <button className={s.moreBtn} onClick={() => { setQ(""); setView("all"); router.push("/"); }}>Clear</button>
          </div>
        )}

        {gatedView ? (
          <EmptyState
            icon={<LogIn size={30} />} title="This shelf needs a key"
            body={`Log in to see your ${view} music. Your collection is waiting.`}
            action={<Link href={`/login?next=${encodeURIComponent(`/?view=${view}`)}`} className="btn btn-brand">Log in</Link>}
          />
        ) : visible.length === 0 ? (
          <EmptyState
            icon={<Headphones size={30} />} title={q ? "Nothing on this frequency" : "Silence… for now"}
            body={q ? "No tracks match that search. Try a different word, or clear the filters." : view === "following" ? "Follow a few artists and their music will land here." : view === "saved" ? "Tap the bookmark on any track to keep it here." : view === "liked" ? "Heart a track and it will show up here." : "Be the first to post music to the feed."}
            action={q ? <button className="btn btn-ghost" onClick={() => setQ("")}>Clear search</button> : <Link href="/create" className="btn btn-brand"><Sparkles size={16} />Post music</Link>}
          />
        ) : (
          <div className={s.grid}>
            {visible.map((t, i) => (
              <React.Fragment key={t.id}>
                <TrackCard track={t} queue={queueIds} index={i} highlight={t.id === highlightId} />
                
                {!currentUser && i === 1 && (
                  <div className={s.joinCard}>
                    <div className={s.joinGlow} />
                    <Music2 size={26} />
                    <div>
                      <h3>Your music belongs here.</h3>
                      <p>Sign up with your Gmail, verify, and post your first AI track in under a minute.</p>
                    </div>
                    <div className={s.joinActions}>
                      <Link href="/signup" className="btn btn-brand btn-sm">Join the studio</Link>
                      <button className="btn btn-ghost btn-sm" onClick={() => { demoLogin(); toast.push({ kind: "ok", msg: "Welcome to the demo studio, Aria." }); }}>Try the demo</button>
                    </div>
                  </div>
                )}
              </React.Fragment>
            ))}
            {loadingMore && <SkeletonCard />}
            {hasMore && <div ref={sentinel} className={s.sentinel} />}
            {!hasMore && filtered.length > PAGE && <div className={s.feedEnd}><EqDot />You've reached the end of the feed. Go make something.</div>}
          </div>
        )}
      </div>

      <aside className={s.rail} aria-label="Discover">
        {currentUser ? (
          <div className={`${s.railCard} ${s.studioCard}`}>
            <Link href={`/profile/${currentUser.handle}`} className={s.studioHead}>
              <Avatar user={currentUser} size={46} />
              <span><strong>{currentUser.name}</strong><em>@{currentUser.handle}</em></span>
            </Link>
            <div className={s.studioStats}>
              <span><strong>{state.tracks.filter((t) => t.userId === currentUser.id).length}</strong><em>tracks</em></span>
              <span><strong>{formatCount(state.tracks.filter((t) => t.userId === currentUser.id).reduce((a, t) => a + likeCount(t), 0))}</strong><em>likes</em></span>
              <span><strong>{formatCount(state.tracks.filter((t) => t.userId === currentUser.id).reduce((a, t) => a + t.plays, 0))}</strong><em>plays</em></span>
            </div>
            <Link href="/create" className="btn btn-brand btn-sm wfull"><Plus size={15} />Post music</Link>
          </div>
        ) : (
          <div className={`${s.railCard} ${s.studioCard}`}>
            <h3 className={s.railTitle}><Sparkles size={16} />Join I Love AI Music</h3>
            <p className={s.railCopy}>A home for AI-made music: the track, the story, the prompt, the lyrics.</p>
            <Link href="/signup" className="btn btn-brand btn-sm wfull">Create your account</Link>
            <button className="btn btn-ghost btn-sm wfull" onClick={() => { demoLogin(); toast.push({ kind: "ok", msg: "Welcome to the demo studio, Aria." }); }}>Enter the demo studio</button>
          </div>
        )}

        <div className={s.railCard}>
          <h3 className={s.railTitle}><TrendingUp size={16} />Studio pulse</h3>
          <div className={s.pulseGrid}>
            <span><Music2 size={15} /><strong>{formatCount(state.tracks.length)}</strong><em>tracks</em></span>
            <span><Play size={14} /><strong>{formatCount(state.tracks.reduce((a, t) => a + t.plays, 0))}</strong><em>plays</em></span>
            <span><Wand2 size={15} /><strong>{formatCount(state.tracks.filter((t) => t.preset).length)}</strong><em>synthesized</em></span>
            <span><MessageCircle size={15} /><strong>{formatCount(state.comments.length)}</strong><em>comments</em></span>
          </div>
        </div>

        {state.users.filter((u) => u.id !== currentUser?.id && !isFollowing(u.id)).slice(0, 3).map((u) => (
          <div className={s.railCard} key={u.id}>
            <h3 className={s.railTitle}><Flame size={16} />Artists to follow</h3>
            <div className={s.suggestRow}>
              <Link href={`/profile/${u.handle}`} className={s.suggestInfo}>
                <Avatar user={u} size={36} />
                <span><strong>{u.name}</strong><em>{state.tracks.filter((t) => t.userId === u.id).length} tracks</em></span>
              </Link>
              <button className={`btn btn-sm ${isFollowing(u.id) ? "btn-ghost" : "btn-outline"}`} onClick={() => {
                if (!currentUser) { toast.push({ kind: "info", msg: "Log in to follow artists.", action: { label: "Log in", fn: () => router.push("/login?next=%2F") } }); return; }
                toggleFollow(u.id);
                toast.push({ kind: "ok", msg: `Following ${u.name}.` });
              }}>{isFollowing(u.id) ? "Following" : "Follow"}</button>
            </div>
          </div>
        ))}

        <div className={s.railFoot}>I Love AI Music · made for machines that dream in audio</div>
      </aside>
      </div>

      {showTop && (
        <button className={s.newPill} onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}>
          <ArrowUp size={15} />Back to the newest
        </button>
      )}
    </div>
  );
}

function EqDot() { return <span className="eq eq-sm on" aria-hidden><i /><i /><i /><i /><i /></span>; }