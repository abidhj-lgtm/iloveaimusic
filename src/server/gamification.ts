import "server-only";
import { SUPABASE_URL, SUPABASE_KEY } from "@/server/env";

const rest = () => `${SUPABASE_URL.replace(/\/+$/, "")}/rest/v1`;

const getHeaders = {
  apikey: SUPABASE_KEY,
  Authorization: `Bearer ${SUPABASE_KEY}`,
  Accept: "application/json"
};

const writeHeaders = {
  ...getHeaders,
  "Content-Type": "application/json",
  Prefer: "return=minimal"
};

/** Updates the user's daily activity streak and awards streak milestones. */
export async function updateUserStreak(userId: string): Promise<void> {
  try {
    // 1. Fetch current streak data
    const res = await fetch(`${rest()}/profiles?id=eq.${userId}&select=current_streak,longest_streak,last_activity_date`, { headers: getHeaders, cache: "no-store" });
    const profiles = await res.json();
    if (!profiles || profiles.length === 0) return;
    
    const profile = profiles[0];
    const now = new Date();
    const lastActivity = profile.last_activity_date ? new Date(profile.last_activity_date) : null;
    
    let newStreak = profile.current_streak || 0;
    
    if (!lastActivity) {
      newStreak = 1; // First activity ever
    } else {
      const lastDay = new Date(lastActivity.getFullYear(), lastActivity.getMonth(), lastActivity.getDate());
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const diffDays = Math.round((today.getTime() - lastDay.getTime()) / (1000 * 60 * 60 * 24));
      
      if (diffDays === 0) return; // Already updated today, do nothing
      else if (diffDays === 1) newStreak += 1; // Consecutive day
      else newStreak = 1; // Streak broken, reset to 1
    }
    
    const longest = Math.max(profile.longest_streak || 0, newStreak);
    
    // 2. Update profile
    await fetch(`${rest()}/profiles?id=eq.${userId}`, {
      method: "PATCH",
      headers: writeHeaders,
      body: JSON.stringify({
        current_streak: newStreak,
        longest_streak: longest,
        last_activity_date: now.toISOString()
      })
    });
    
    // 3. Award streak milestones
    await checkStreakMilestones(userId, newStreak);
    
    console.log(`[Gamification] Updated streak for ${userId}: ${newStreak} days`);
  } catch (err) {
    console.error("Failed to update streak:", err);
  }
}

/** Checks and awards milestones for streaks. */
async function checkStreakMilestones(userId: string, streak: number): Promise<void> {
  const thresholds = [3, 7, 14, 30, 50, 100];
  for (const target of thresholds) {
    if (streak === target) {
      await awardMilestone(userId, `streak_${target}`, target, null);
    }
  }
}

/** Checks and awards milestones for track stats (plays, likes). */
export async function checkTrackMilestones(trackId: string, userId: string, plays: number, likes: number): Promise<void> {
  const playThresholds = [10, 50, 100, 500, 1000, 5000];
  const likeThresholds = [5, 10, 50, 100, 500];
  
  for (const target of playThresholds) {
    if (plays === target) {
      await awardMilestone(userId, `plays_${target}`, target, trackId);
    }
  }
  
  for (const target of likeThresholds) {
    if (likes === target) {
      await awardMilestone(userId, `likes_${target}`, target, trackId);
    }
  }
}

/** Awards a milestone to a user if they haven't already received it. */
async function awardMilestone(userId: string, type: string, value: number, trackId: string | null): Promise<void> {
  try {
    // Check if already awarded
    const checkRes = await fetch(`${rest()}/milestones?user_id=eq.${userId}&type=eq.${type}&select=id`, { headers: getHeaders, cache: "no-store" });
    const existing = await checkRes.json();
    if (existing && existing.length > 0) return;
    
    // Award it
    await fetch(`${rest()}/milestones`, {
      method: "POST",
      headers: writeHeaders,
      body: JSON.stringify({
        user_id: userId,
        track_id: trackId,
        type,
        value
      })
    });
    console.log(`[Gamification] Awarded milestone ${type} to user ${userId}`);
  } catch (err) {
    console.error("Failed to award milestone:", err);
  }
}