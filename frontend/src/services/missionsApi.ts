import { apiClient } from "./apiClient";
import type { Mission } from "./types";

function missionCacheKey(type?: string) {
  return `study-buddy-missions-cache:${type ?? "all"}`;
}

export async function getMissions(type?: string, signal?: AbortSignal) {
  const response = await apiClient.get<Mission[]>("/missions", {
    params: type ? { type } : undefined,
    signal,
    timeout: 15000,
  });
  if (typeof window !== "undefined") {
    window.localStorage.setItem(missionCacheKey(type), JSON.stringify(response.data));
  }
  return response.data;
}

export function getCachedMissions(type?: string) {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(missionCacheKey(type));
    return raw ? (JSON.parse(raw) as Mission[]) : null;
  } catch {
    return null;
  }
}

export async function completeMission(missionId: string) {
  const response = await apiClient.post<Mission>(`/missions/${missionId}/complete`);
  return response.data;
}

export async function claimMission(missionId: string) {
  const response = await apiClient.post<Mission>(`/missions/${missionId}/claim`);
  return response.data;
}

