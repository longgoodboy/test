import { apiClient } from "./apiClient";
import type { Mission, QuestRefreshResponse, QuestRefreshStatus } from "./types";

const MISSION_CACHE_TTL_MS = 90_000;

type CachedMissionsEnvelope = {
  data: Mission[];
  timestamp: number;
};

const missionRequestPromises = new Map<string, Promise<Mission[]>>();

function missionCacheKey(type?: string) {
  return `study-buddy-missions-cache:${type ?? "all"}`;
}

function readCachedMissionsEnvelope(type?: string) {
  if (typeof window === "undefined") return null;

  try {
    const raw = window.localStorage.getItem(missionCacheKey(type));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Mission[] | CachedMissionsEnvelope;
    if (parsed && typeof parsed === "object" && "data" in parsed && "timestamp" in parsed) {
      if (Date.now() - parsed.timestamp > MISSION_CACHE_TTL_MS) return null;
      return parsed.data;
    }
    return parsed as Mission[];
  } catch {
    return null;
  }
}

function writeCachedMissions(type: string | undefined, data: Mission[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      missionCacheKey(type),
      JSON.stringify({
        data,
        timestamp: Date.now(),
      } satisfies CachedMissionsEnvelope),
    );
  } catch {
    // ignore cache write failures
  }
}

export function setCachedMissions(type: string | undefined, data: Mission[]) {
  writeCachedMissions(type, data);
}

export async function getMissions(type?: string, signal?: AbortSignal, options?: { force?: boolean }) {
  const cacheKey = missionCacheKey(type);
  const cached = options?.force ? null : readCachedMissionsEnvelope(type);
  if (cached) {
    return cached;
  }

  const pending = missionRequestPromises.get(cacheKey);
  if (pending && !options?.force) {
    return pending;
  }

  const request = apiClient
    .get<Mission[]>("/missions", {
      params: type ? { type } : undefined,
      signal,
      timeout: 15000,
    })
    .then((response) => {
      writeCachedMissions(type, response.data);
      return response.data;
    })
    .finally(() => {
      missionRequestPromises.delete(cacheKey);
    });

  missionRequestPromises.set(cacheKey, request);
  return request;
}

export function getCachedMissions(type?: string) {
  return readCachedMissionsEnvelope(type);
}

export async function completeMission(missionId: string) {
  const response = await apiClient.post<Mission>(`/missions/${missionId}/complete`);
  return response.data;
}

export async function claimMission(missionId: string) {
  const response = await apiClient.post<Mission>(`/missions/${missionId}/claim`);
  return response.data;
}

export async function getQuestRefreshStatus(questScope: "daily" | "weekly") {
  const response = await apiClient.get<QuestRefreshStatus>("/quests/refresh-ai/status", {
    params: { quest_scope: questScope },
  });
  return response.data;
}

export async function refreshAiQuests(questScope: "daily" | "weekly") {
  const response = await apiClient.post<QuestRefreshResponse>("/quests/refresh-ai", {
    quest_scope: questScope,
  });
  return response.data;
}

export async function recordQuestProgressEvent(eventType: string, amount = 1) {
  const response = await apiClient.post<{ eventType: string; targetType: string }>("/quests/progress-event", {
    event_type: eventType,
    amount,
  });
  return response.data;
}

