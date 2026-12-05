"use client";

import { useEffect, useState, useTransition } from "react";
import { UserPlus, UserCheck, Loader2 } from "lucide-react";
import s from "./follow-button.module.css";

export function FollowButton({ targetId, initialFollowing, size = "md", onToggle }: {
  targetId: string;
  initialFollowing?: boolean;
  size?: "sm" | "md";
  onToggle?: (nowFollowing: boolean) => void;
}) {
  const [following, setFollowing] = useState(!!initialFollowing);
  const [hover, setHover] = useState(false);
  const [pending, setPending] = useState(false);
  const [resolved, setResolved] = useState(!!initialFollowing);

  useEffect(() => {
    if (initialFollowing !== undefined) { setFollowing(initialFollowing); setResolved(true); return; }
    let alive = true;
    fetch(`/api/follows?mode=status&target=${encodeURIComponent(targetId)}`, { cache: "no-store" })
      .then((r) => r.ok ? r.json() : Promise.reject())
      .then((d) => { if (alive && d?.ok) { setFollowing(!!d.following); setResolved(true); } })
      .catch(() => { if (alive) setResolved(true); });
    return () => { alive = false; };
  }, [targetId, initialFollowing]);

  const toggle = async () => {
    if (pending) return;
    setPending(true);
    const next = !following;
    setFollowing(next); // optimistic
    try {
      const res = await fetch("/api/follows", {
        method: next ? "POST" : "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetId })
      });
      const d = await res.json().catch(() => ({}));
      if (!d?.ok) { setFollowing(following); } // rollback
      onToggle?.(next);
    } catch {
      setFollowing(following);
    } finally {
      setPending(false);
    }
  };

  if (!resolved) {
    return <button className={`${s.fb} ${s[size]}`} disabled aria-busy>
      <Loader2 size={size === "sm" ? 12 : 14} className={s.spin} />
    </button>;
  }

  const label = following ? (hover ? "Unfollow" : "Following") : "Follow";
  const Icon = following ? UserCheck : UserPlus;

  return (
    <button
      className={`${s.fb} ${s[size]}${following ? ` ${s.on}` : ""}`}
      onClick={toggle}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      aria-pressed={following}
      aria-label={label}
      disabled={pending}
    >
      {pending ? <Loader2 size={size === "sm" ? 12 : 14} className={s.spin} /> : <Icon size={size === "sm" ? 12 : 14} />}
      <span>{label}</span>
    </button>
  );
}