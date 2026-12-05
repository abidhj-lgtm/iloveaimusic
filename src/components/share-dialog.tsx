"use client";

import { useState, useEffect } from "react";
import { X, Copy, Check, Share2, Link2 } from "lucide-react";
import { coverUrl } from "@/lib/covers";
import { useToast } from "@/lib/store";

export function ShareDialog({ track, onClose }: { track: any; onClose: () => void }) {
  const toast = useToast();
  const [copied, setCopied] = useState(false);
  const shareUrl = typeof window !== "undefined" ? `${window.location.origin}/track/${track.legacy_id ?? track.id}` : "";

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      toast.push({ kind: "ok", msg: "Link copied to clipboard!" });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.push({ kind: "err", msg: "Failed to copy link." });
    }
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${track.title} by ${track.artistName}`,
          text: `Check out this AI-generated track: ${track.title}`,
          url: shareUrl,
        });
      } catch (err) {
        // User cancelled or share failed, fallback to copy
        handleCopy();
      }
    } else {
      handleCopy();
    }
  };

  return (
    <div className="share-scrim" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="share-dialog" role="dialog" aria-modal="true" aria-label="Share track">
        <div className="share-head">
          <h3>Share this track</h3>
          <button className="share-close" onClick={onClose} aria-label="Close share dialog">
            <X size={18} />
          </button>
        </div>

        <div className="share-preview">
          <div className="share-cover">
            <img src={coverUrl(track.coverSeed, track.coverPalette)} alt={track.title} />
          </div>
          <div className="share-info">
            <h4>{track.title}</h4>
            <p>{track.artistName}</p>
            <span className="share-og-badge">
              <Link2 size={10} /> iloveaimusic.com
            </span>
          </div>
        </div>

        <div className="share-actions">
          <button className="share-btn primary" onClick={handleNativeShare}>
            <Share2 size={16} /> {typeof navigator !== "undefined" && navigator.share ? "Share" : "Copy Link"}
          </button>
          <button className="share-btn secondary" onClick={handleCopy}>
            {copied ? <Check size={16} /> : <Copy size={16} />}
            {copied ? "Copied!" : "Copy Link"}
          </button>
        </div>
      </div>
    </div>
  );
}