"use client";

import { useEffect, useState } from "react";
import { useToast } from "@/lib/store";

export function DigestPreference() {
  const toast = useToast();
  const [enabled, setEnabled] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    fetch("/api/profile/me", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (typeof d?.profile?.digest_enabled === "boolean") setEnabled(d.profile.digest_enabled);
        setLoaded(true);
      })
      .catch(() => setLoaded(true));
  }, []);

  const save = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/profile/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ digest_enabled: enabled })
      });
      const d = await res.json();
      if (d?.ok) toast.push({ kind: "ok", msg: "Digest preference saved." });
      else toast.push({ kind: "err", msg: d?.error ?? "Could not save." });
    } catch {
      toast.push({ kind: "err", msg: "Network error." });
    }
    setSaving(false);
  };

  return (
    <div className="field">
      <label className="label">Weekly digest</label>
      <p className="hint">Get a recap email every week with top tracks, the active challenge, and new creators.</p>
      <label className="toggle">
        <input type="checkbox" checked={enabled} disabled={!loaded} onChange={(e) => setEnabled(e.target.checked)} />
        <span>{enabled ? "Subscribed" : "Unsubscribed"}</span>
      </label>
      <button className="btn btn-sm" onClick={save} disabled={saving || !loaded}>
        {saving ? "Saving…" : "Save preference"}
      </button>
    </div>
  );
}