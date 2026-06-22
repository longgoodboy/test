import { apiClient } from "./apiClient";
import type { DashboardData } from "./types";

const DASHBOARD_CACHE_KEY = "study-buddy-dashboard-cache";

function readCachedDashboard() {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(DASHBOARD_CACHE_KEY);
    return raw ? (JSON.parse(raw) as DashboardData) : null;
  } catch {
    return null;
  }
}

export async function getDashboard() {
  const response = await apiClient.get<DashboardData>("/dashboard");
  if (typeof window !== "undefined") {
    window.localStorage.setItem(DASHBOARD_CACHE_KEY, JSON.stringify(response.data));
  }
  return response.data;
}

export function getCachedDashboard() {
  return readCachedDashboard();
}

