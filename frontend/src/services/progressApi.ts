import { apiClient } from "./apiClient";
import type { ProgressSummary } from "./types";

const PROGRESS_SUMMARY_CACHE_KEY = "study-buddy:progress-summary";
const PROGRESS_SUMMARY_CACHE_TTL_MS = 90_000;
let progressSummaryRequestPromise: Promise<ProgressSummary> | null = null;

type CachedProgressSummary = {
  data: ProgressSummary;
  timestamp: number;
};

function readProgressSummaryEnvelope(): CachedProgressSummary | null {
  if (typeof window === "undefined") return null;

  try {
    const raw = window.sessionStorage.getItem(PROGRESS_SUMMARY_CACHE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as CachedProgressSummary;
  } catch {
    return null;
  }
}

function writeProgressSummaryCache(data: ProgressSummary) {
  if (typeof window === "undefined") return;

  try {
    window.sessionStorage.setItem(
      PROGRESS_SUMMARY_CACHE_KEY,
      JSON.stringify({
        data,
        timestamp: Date.now(),
      } satisfies CachedProgressSummary),
    );
  } catch {
    // ignore cache write failures
  }
}

export function readCachedProgressSummary(maxAgeMs = PROGRESS_SUMMARY_CACHE_TTL_MS) {
  const cached = readProgressSummaryEnvelope();
  if (!cached) return null;
  if (Date.now() - cached.timestamp > maxAgeMs) return null;
  return cached.data;
}

export async function getProgressSummary(options?: { force?: boolean; signal?: AbortSignal }) {
  const cached = options?.force ? null : readCachedProgressSummary();
  if (cached) {
    return cached;
  }

  if (progressSummaryRequestPromise && !options?.force) {
    return progressSummaryRequestPromise;
  }

  progressSummaryRequestPromise = apiClient
    .get<ProgressSummary>("/progress/summary", { signal: options?.signal })
    .then((response) => {
      writeProgressSummaryCache(response.data);
      return response.data;
    })
    .finally(() => {
      progressSummaryRequestPromise = null;
    });

  return progressSummaryRequestPromise;
}
