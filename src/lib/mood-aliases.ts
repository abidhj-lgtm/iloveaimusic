// Maps mood chip labels to the keywords that should match them in a track's stylePrompt
export const MOOD_ALIASES: Record<string, string[]> = {
  "chill": ["chill", "relax", "calm", "mellow", "soft", "laid-back", "laid back"],
  "energetic": ["energetic", "upbeat", "high-energy", "fast", "hype", "pump", "bouncy"],
  "melancholic": ["melancholic", "melancholy", "sad", "somber", "emotional", "wistful", "bittersweet"],
  "cinematic": ["cinematic", "epic", "orchestral", "film", "dramatic", "sweeping"],
  "lo-fi": ["lo-fi", "lofi", "lo fi", "chillhop", "study beats", "dusty"],
  "focus": ["focus", "concentration", "study", "work", "deep", "ambient"],
  "workout": ["workout", "gym", "exercise", "training", "pump", "cardio"],
  "dark": ["dark", "gothic", "haunting", "eerie", "shadowy", "ominous", "noir"],
  "instrumental": ["instrumental", "no vocals", "no vocal"],
};

/**
 * Returns true if the track's stylePrompt matches the given mood chip.
 * Falls back to direct substring match if no aliases are defined.
 */
export function trackMatchesMood(stylePrompt: string | null | undefined, mood: string): boolean {
  if (!stylePrompt || !mood || mood === "all") return true;
  
  // Safely convert to string and lowercase to prevent crashes on null/undefined
  const prompt = String(stylePrompt).toLowerCase();
  const keywords = MOOD_ALIASES[mood.toLowerCase()] ?? [mood.toLowerCase()];
  
  return keywords.some((kw) => prompt.includes(kw));
}