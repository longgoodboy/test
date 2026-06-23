import type { Quiz } from "../../services/types";

export type StoredQuizPomodoroSession = {
  breakEndsAt?: string;
  currentQuestionIndex: number;
  isOnBreak: boolean;
  quiz: Quiz;
  returnTo: string;
  selectedAnswers: Record<string, string>;
  updatedAt: string;
};

const STORAGE_KEY = "buddy-study-active-quiz-session";
export const QUIZ_POMODORO_SESSION_UPDATED_EVENT = "buddy-study-quiz-pomodoro-session-updated";

function emitSessionUpdated() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(QUIZ_POMODORO_SESSION_UPDATED_EVENT));
}

function readStorage() {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(STORAGE_KEY);
}

export function readActiveQuizPomodoroSession() {
  const raw = readStorage();
  if (!raw) return null;

  try {
    const session = JSON.parse(raw) as StoredQuizPomodoroSession;
    if (session.isOnBreak && session.breakEndsAt && Date.parse(session.breakEndsAt) <= Date.now()) {
      const expiredSession = {
        ...session,
        breakEndsAt: undefined,
        isOnBreak: false,
        updatedAt: new Date().toISOString(),
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(expiredSession));
      emitSessionUpdated();
      return expiredSession;
    }
    return session;
  } catch {
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(STORAGE_KEY);
    }
    return null;
  }
}

export function writeActiveQuizPomodoroSession(session: StoredQuizPomodoroSession) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  emitSessionUpdated();
}

export function patchActiveQuizPomodoroSession(
  patch: Partial<StoredQuizPomodoroSession>,
) {
  const current = readActiveQuizPomodoroSession();
  if (!current) return null;

  const nextSession = {
    ...current,
    ...patch,
    updatedAt: new Date().toISOString(),
  };
  writeActiveQuizPomodoroSession(nextSession);
  return nextSession;
}

export function clearActiveQuizPomodoroSession() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(STORAGE_KEY);
  emitSessionUpdated();
}
