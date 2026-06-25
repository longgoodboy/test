import { apiClient } from "./apiClient";
import type { DashboardData } from "./types";
import { repairMojibakeDeep } from "../utils/repairMojibake";

const DASHBOARD_CACHE_KEY = "study-buddy-dashboard-cache";
const DASHBOARD_CACHE_TTL_MS = 90_000;

type CachedDashboardEnvelope = {
  data: DashboardData;
  timestamp: number;
};

let dashboardRequestPromise: Promise<DashboardData> | null = null;

function readCachedDashboard() {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(DASHBOARD_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DashboardData | CachedDashboardEnvelope;
    if (parsed && typeof parsed === "object" && "data" in parsed && "timestamp" in parsed) {
      if (Date.now() - parsed.timestamp > DASHBOARD_CACHE_TTL_MS) return null;
      return repairMojibakeDeep(parsed.data);
    }
    return repairMojibakeDeep(parsed as DashboardData);
  } catch {
    return null;
  }
}

function writeCachedDashboard(data: DashboardData) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      DASHBOARD_CACHE_KEY,
      JSON.stringify({
        data,
        timestamp: Date.now(),
      } satisfies CachedDashboardEnvelope),
    );
  } catch {
    // ignore cache write failures
  }
}

export async function getDashboard(options?: { force?: boolean; signal?: AbortSignal }) {
  const cached = options?.force ? null : readCachedDashboard();
  if (cached) {
    return cached;
  }

  if (dashboardRequestPromise && !options?.force) {
    return dashboardRequestPromise;
  }

  dashboardRequestPromise = apiClient
    .get<DashboardData>("/dashboard", { signal: options?.signal })
    .then((response) => {
      const normalized = repairMojibakeDeep(response.data);
      writeCachedDashboard(normalized);
      return normalized;
    })
    .finally(() => {
      dashboardRequestPromise = null;
    });

  return dashboardRequestPromise;
}

export function getCachedDashboard() {
  return readCachedDashboard();
}

