import type { Quiz } from "../../services/types";

export type StoredQuizPomodoroSession = {
  breakEndsAt?: string;
  breakDurationSeconds?: number;
  breakRemainingSeconds?: number;
  currentQuestionIndex: number;
  hasUsedPomodoroBreak?: boolean;
  isBreakPaused?: boolean;
  isOnBreak: boolean;
  quiz: Quiz;
  quizRemainingSeconds?: number;
  returnTo: string;
  selectedAnswers: Record<string, string>;
  updatedAt: string;
  userKey?: string;
  vocabularyPhase?: "review" | "test";
  vocabularyReviewMode?: "manual" | "auto";
  reviewedVocabularyCardIds?: string[];
};

const LEGACY_STORAGE_KEY = "buddy-study-active-quiz-session";
const STORAGE_KEY_PREFIX = "buddy-study-active-quiz-session:";
export const QUIZ_POMODORO_SESSION_UPDATED_EVENT = "buddy-study-quiz-pomodoro-session-updated";

export function getQuizPomodoroSessionUserKey(userId: string | number | null | undefined, mode?: string) {
  if (mode === "guest") return "guest";
  if (userId !== null && userId !== undefined && String(userId).trim()) {
    return String(userId);
  }
  return "signed-out";
}

function getStorageKey(userKey?: string | number | null) {
  const normalizedUserKey = userKey !== null && userKey !== undefined && String(userKey).trim()
    ? String(userKey)
    : "signed-out";
  return `${STORAGE_KEY_PREFIX}${normalizedUserKey}`;
}

function emitSessionUpdated() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(QUIZ_POMODORO_SESSION_UPDATED_EVENT));
}

function readStorage(userKey?: string | number | null) {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(getStorageKey(userKey));
}

export function readActiveQuizPomodoroSession(userKey?: string | number | null) {
  const raw = readStorage(userKey);
  if (!raw) return null;

  try {
    const session = JSON.parse(raw) as StoredQuizPomodoroSession;
    if (session.isOnBreak && !session.isBreakPaused && session.breakEndsAt && Date.parse(session.breakEndsAt) <= Date.now()) {
      const expiredSession = {
        ...session,
        breakEndsAt: undefined,
        breakRemainingSeconds: 0,
        isBreakPaused: false,
        isOnBreak: false,
        updatedAt: new Date().toISOString(),
      };
      window.localStorage.setItem(getStorageKey(userKey), JSON.stringify(expiredSession));
      emitSessionUpdated();
      return expiredSession;
    }
    return session;
  } catch {
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(getStorageKey(userKey));
    }
    return null;
  }
}

export function getQuizPomodoroSecondsLeft(session: StoredQuizPomodoroSession | null) {
  if (!session?.isOnBreak) return 0;

  if (session.isBreakPaused) {
    return Math.max(0, session.breakRemainingSeconds ?? session.breakDurationSeconds ?? 5 * 60);
  }

  if (session.breakEndsAt) {
    return Math.max(0, Math.ceil((Date.parse(session.breakEndsAt) - Date.now()) / 1000));
  }

  return Math.max(0, session.breakRemainingSeconds ?? session.breakDurationSeconds ?? 5 * 60);
}

export function writeActiveQuizPomodoroSession(session: StoredQuizPomodoroSession, userKey?: string | number | null) {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(LEGACY_STORAGE_KEY);
  window.localStorage.setItem(getStorageKey(userKey), JSON.stringify({ ...session, userKey: String(userKey ?? "signed-out") }));
  emitSessionUpdated();
}

export function patchActiveQuizPomodoroSession(
  patch: Partial<StoredQuizPomodoroSession>,
  userKey?: string | number | null,
) {
  const current = readActiveQuizPomodoroSession(userKey);
  if (!current) return null;

  const nextSession = {
    ...current,
    ...patch,
    updatedAt: new Date().toISOString(),
  };
  writeActiveQuizPomodoroSession(nextSession, userKey);
  return nextSession;
}

export function clearActiveQuizPomodoroSession(userKey?: string | number | null) {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(getStorageKey(userKey));
  window.localStorage.removeItem(LEGACY_STORAGE_KEY);
  emitSessionUpdated();
}
