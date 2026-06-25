import { apiClient } from "./apiClient";
import type { Achievement } from "./types";

const ACHIEVEMENTS_CACHE_KEY = "study-buddy:achievements";
const ACHIEVEMENTS_CACHE_TTL_MS = 90_000;
let achievementsRequestPromise: Promise<Achievement[]> | null = null;

type CachedAchievements = {
  data: Achievement[];
  timestamp: number;
};

function writeAchievementsCache(data: Achievement[]) {
  if (typeof window === "undefined") return;

  try {
    window.sessionStorage.setItem(
      ACHIEVEMENTS_CACHE_KEY,
      JSON.stringify({
        data,
        timestamp: Date.now(),
      } satisfies CachedAchievements),
    );
  } catch {
    // ignore cache write failures
  }
}

export function readCachedAchievements(maxAgeMs = ACHIEVEMENTS_CACHE_TTL_MS) {
  if (typeof window === "undefined") return null;

  try {
    const raw = window.sessionStorage.getItem(ACHIEVEMENTS_CACHE_KEY);
    if (!raw) return null;
    const cached = JSON.parse(raw) as CachedAchievements;
    if (Date.now() - cached.timestamp > maxAgeMs) return null;
    return cached.data;
  } catch {
    return null;
  }
}

export async function getAchievements(options?: { force?: boolean; signal?: AbortSignal }) {
  const cached = options?.force ? null : readCachedAchievements();
  if (cached) {
    return cached;
  }

  if (achievementsRequestPromise && !options?.force) {
    return achievementsRequestPromise;
  }

  achievementsRequestPromise = apiClient
    .get<Achievement[]>("/achievements", { signal: options?.signal })
    .then((response) => {
      writeAchievementsCache(response.data);
      return response.data;
    })
    .finally(() => {
      achievementsRequestPromise = null;
    });

  return achievementsRequestPromise;
}

export async function claimAchievement(achievementId: string) {
  const response = await apiClient.post<Achievement>(`/achievements/${achievementId}/claim`);
  const cached = readCachedAchievements(Number.POSITIVE_INFINITY) ?? [];
  if (cached.length > 0) {
    writeAchievementsCache(cached.map((item) => (item.id === response.data.id ? { ...item, ...response.data } : item)));
  }
  return response.data;
}
