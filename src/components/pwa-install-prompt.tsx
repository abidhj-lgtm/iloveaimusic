"use client";

import { useState, useEffect } from "react";
import { Download, X, Share } from "lucide-react";

export default function PwaInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [showPrompt, setShowPrompt] = useState(false);
  const [isIos, setIsIos] = useState(false);

  useEffect(() => {
    // 1. Check if already dismissed
    const dismissed = localStorage.getItem("iloveai:pwa-dismissed");
    if (dismissed) return;

    // 2. Check if already installed/running in standalone mode
    if (window.matchMedia("(display-mode: standalone)").matches) return;

    // 3. Detect iOS for custom instructions
    const ua = window.navigator.userAgent;
    const isStandaloneIos = window.navigator.standalone;
    if (/iPad|iPhone|iPod/.test(ua) && !isStandaloneIos) {
      setIsIos(true);
      setTimeout(() => setShowPrompt(true), 4000);
      return;
    }

    // 4. Standard beforeinstallprompt for Android/Desktop
    const handler = (e: any) => {
      e.preventDefault();
      setDeferredPrompt(e);
      // Delay showing so it doesn't interrupt the initial page load experience
      setTimeout(() => setShowPrompt(true), 3000);
    };

    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === "accepted") {
      setShowPrompt(false);
      localStorage.setItem("iloveai:pwa-dismissed", "true");
    }
    setDeferredPrompt(null);
  };

  const handleDismiss = () => {
    setShowPrompt(false);
    localStorage.setItem("iloveai:pwa-dismissed", "true");
  };

  if (!showPrompt) return null;

  return (
    <div className="pwa-prompt">
      <div className="pwa-prompt-content">
        {isIos ? <Share size={20} className="pwa-icon" /> : <Download size={20} className="pwa-icon" />}
        <div className="pwa-text">
          <strong>{isIos ? "Add to Home Screen" : "Install I Love AI Music"}</strong>
          <span>
            {isIos 
              ? "Tap the Share button, then 'Add to Home Screen' for quick access." 
              : "Get quick access and a better, app-like listening experience."}
          </span>
        </</div>
        <div className="pwa-actions">
          {!isIos && (
            <button className="pwa-btn primary" onClick={handleInstall}>
              Install
            </button>
          )}
          <button className="pwa-btn ghost" onClick={handleDismiss} aria-label="Dismiss">
            <X size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}