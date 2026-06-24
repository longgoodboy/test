import { apiClient } from "./apiClient";
import type { DashboardData } from "./types";
import { repairMojibakeDeep } from "../utils/repairMojibake";

const DASHBOARD_CACHE_KEY = "study-buddy-dashboard-cache";

function readCachedDashboard() {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(DASHBOARD_CACHE_KEY);
    return raw ? repairMojibakeDeep(JSON.parse(raw) as DashboardData) : null;
  } catch {
    return null;
  }
}

export async function getDashboard() {
  const response = await apiClient.get<DashboardData>("/dashboard");
  const normalized = repairMojibakeDeep(response.data);
  if (typeof window !== "undefined") {
    window.localStorage.setItem(DASHBOARD_CACHE_KEY, JSON.stringify(normalized));
  }
  return normalized;
}

export function getCachedDashboard() {
  return readCachedDashboard();
}

