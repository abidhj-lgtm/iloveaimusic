"use client";

import { useEffect, useRef } from "react";
import { useSearchParams } from "next/navigation";

/**
 * Reads ?prompt=… from the URL once on mount and seeds the prompt textarea.
 * The studio page owns the actual input — this just hands it the value.
 */
export default function CreatePrefill() {
  const params = useSearchParams();
  const appliedRef = useRef(false);

  useEffect(() => {
    if (appliedRef.current) return;
    const raw = params.get("prompt");
    if (!raw) return;
    const decoded = decodeURIComponent(raw).slice(0, 2000);

    const tryApply = () => {
      const ta = document.querySelector<HTMLTextAreaElement>(
        'textarea[name="stylePrompt"], textarea[placeholder*="prompt" i], textarea[aria-label*="prompt" i]'
      );
      if (!ta) return false;
      const nativeSetter = Object.getOwnPropertyDescriptor(
        window.HTMLTextAreaElement.prototype, "value"
      )?.set;
      nativeSetter?.call(ta, decoded);
      ta.dispatchEvent(new Event("input", { bubbles: true }));
      ta.focus();
      try { ta.setSelectionRange(decoded.length, decoded.length); } catch { /* ignore */ }
      appliedRef.current = true;
      return true;
    };

    if (tryApply()) return;

    const ob = new MutationObserver(() => { if (tryApply()) ob.disconnect(); });
    ob.observe(document.body, { childList: true, subtree: true });
    const timeout = window.setTimeout(() => ob.disconnect(), 4000);
    return () => { ob.disconnect(); clearTimeout(timeout); };
  }, [params]);

  return null;
}