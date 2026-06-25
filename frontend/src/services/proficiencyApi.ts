import { apiClient } from "./apiClient";
import type {
  PlacementAnswerResult,
  PlacementStartResponse,
  PlacementStatus,
  UserProficiency,
} from "./types";

const PROFICIENCY_CACHE_KEY = "study-buddy:proficiency-me";
const PROFICIENCY_CACHE_TTL_MS = 90_000;
let proficiencyRequestPromise: Promise<UserProficiency> | null = null;

type CachedProficiency = {
  data: UserProficiency;
  timestamp: number;
};

function writeProficiencyCache(data: UserProficiency) {
  if (typeof window === "undefined") return;

  try {
    window.sessionStorage.setItem(
      PROFICIENCY_CACHE_KEY,
      JSON.stringify({
        data,
        timestamp: Date.now(),
      } satisfies CachedProficiency),
    );
  } catch {
    // ignore cache write failures
  }
}

export function readCachedProficiency(maxAgeMs = PROFICIENCY_CACHE_TTL_MS) {
  if (typeof window === "undefined") return null;

  try {
    const raw = window.sessionStorage.getItem(PROFICIENCY_CACHE_KEY);
    if (!raw) return null;
    const cached = JSON.parse(raw) as CachedProficiency;
    if (Date.now() - cached.timestamp > maxAgeMs) return null;
    return cached.data;
  } catch {
    return null;
  }
}

export const getProficiencyMe = async (options?: { force?: boolean; signal?: AbortSignal }): Promise<UserProficiency> => {
  const cached = options?.force ? null : readCachedProficiency();
  if (cached) {
    return cached;
  }

  if (proficiencyRequestPromise && !options?.force) {
    return proficiencyRequestPromise;
  }

  proficiencyRequestPromise = apiClient
    .get("/proficiency/me", { signal: options?.signal })
    .then((response) => {
      writeProficiencyCache(response.data);
      return response.data;
    })
    .finally(() => {
      proficiencyRequestPromise = null;
    });

  return proficiencyRequestPromise;
};

export const getPlacementStatus = async (): Promise<PlacementStatus> => {
  const response = await apiClient.get("/proficiency/placement/status");
  return response.data;
};

export const startPlacementTest = async (): Promise<PlacementStartResponse> => {
  const response = await apiClient.post("/proficiency/placement/start");
  return response.data;
};

export const submitPlacementAnswer = async (
  testId: string,
  questionId: string,
  selectedOptionId: string,
): Promise<PlacementAnswerResult> => {
  const response = await apiClient.post("/proficiency/placement/answer", {
    testId,
    questionId,
    selectedOptionId,
  });
  return response.data;
};
