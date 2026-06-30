import { isAxiosError } from "axios";
import { apiClient } from "./apiClient";
import type { AdaptiveQuizPath, Quiz, QuizAttempt } from "./types";

type QuizTopic = { id: string; slug: string; name: string; description: string };

const QUIZ_TOPICS_CACHE_KEY = "study-buddy:quiz-topics";
const QUIZ_TOPICS_CACHE_TTL_MS = 5 * 60_000;
let quizTopicsRequestPromise: Promise<QuizTopic[]> | null = null;

function readCachedQuizTopics(maxAgeMs = QUIZ_TOPICS_CACHE_TTL_MS) {
  if (typeof window === "undefined") return null;

  try {
    const raw = window.sessionStorage.getItem(QUIZ_TOPICS_CACHE_KEY);
    if (!raw) return null;
    const cached = JSON.parse(raw) as { data: QuizTopic[]; timestamp: number };
    if (Date.now() - cached.timestamp > maxAgeMs) return null;
    return cached.data;
  } catch {
    return null;
  }
}

function writeCachedQuizTopics(data: QuizTopic[]) {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(
      QUIZ_TOPICS_CACHE_KEY,
      JSON.stringify({
        data,
        timestamp: Date.now(),
      }),
    );
  } catch {
    // ignore cache write failures
  }
}

export async function getQuizzes() {
  const response = await apiClient.get<Quiz[]>("/quizzes");
  return response.data;
}

export async function getQuiz(quizId: string) {
  const response = await apiClient.get<Quiz>(`/quizzes/${quizId}`);
  return response.data;
}

export async function generateQuiz(params: { count?: number; difficulty?: string; questionTypes?: string[]; cefrLevel?: string; mode?: string; topicId?: string; includeLearned?: boolean; adaptivePath?: boolean } = {}) {
  const response = await apiClient.get<Quiz>("/quizzes/generate", {
    params: {
      count: params.count,
      difficulty: params.difficulty ?? "beginner",
      questionTypes: (params.questionTypes ?? ["meaning", "reverse", "pronunciation", "type", "fill_blank"]).join(","),
      cefrLevel: params.cefrLevel,
      mode: params.mode,
      topicId: params.topicId,
      includeLearned: params.includeLearned,
      adaptivePath: params.adaptivePath,
    },
  });
  return response.data;
}

export async function getAdaptiveQuizPath(params: { count?: number; mode?: string; topicId?: string } = {}, options?: { signal?: AbortSignal }) {
  const response = await apiClient.get<AdaptiveQuizPath>("/quizzes/adaptive-path", {
    params: {
      count: params.count,
      mode: params.mode,
      topicId: params.topicId,
    },
    signal: options?.signal,
  });
  return response.data;
}

export async function getQuizTopics(options?: { force?: boolean; signal?: AbortSignal }) {
  const cached = options?.force ? null : readCachedQuizTopics();
  if (cached) {
    return cached;
  }

  if (quizTopicsRequestPromise && !options?.force) {
    return quizTopicsRequestPromise;
  }

  quizTopicsRequestPromise = apiClient
    .get<QuizTopic[]>("/quizzes/topics", {
      signal: options?.signal,
    })
    .then((response) => {
      writeCachedQuizTopics(response.data);
      return response.data;
    })
    .finally(() => {
      quizTopicsRequestPromise = null;
    });

  return quizTopicsRequestPromise;
}


export async function submitQuizAttempt(quizId: string, answers: Array<{ questionId: string; selectedOptionId: string }>, submissionToken?: string) {
  const response = await apiClient.post<QuizAttempt>(`/quizzes/${quizId}/attempts`, { answers, submissionToken });
  return response.data;
}

export async function resumeQuizTimer(quizId: string, remainingSeconds: number) {
  const response = await apiClient.post<{ quizId: string; expiresAt: string }>(`/quizzes/${quizId}/resume-timer`, { remainingSeconds });
  return response.data;
}

export async function submitGeneratedQuizAttempt(quizId: string, answers: Array<{ questionId: string; selectedOptionId: string }>, submissionToken?: string) {
  const response = await apiClient.post<QuizAttempt>(`/quizzes/${quizId}/attempts`, { answers, submissionToken });
  return response.data;
}

export async function getQuizAttempt(attemptId: string) {
  const response = await apiClient.get<QuizAttempt>(`/quizzes/attempts/${attemptId}`);
  return response.data;
}

export function isQuizSessionExpiredError(error: unknown) {
  if (!isAxiosError(error)) return false;
  const details = error.response?.data?.details;
  return error.response?.status === 410 && details?.code === "QUIZ_SESSION_EXPIRED";
}
