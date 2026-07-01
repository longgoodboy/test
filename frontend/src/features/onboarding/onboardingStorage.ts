const ONBOARDING_STORAGE_PREFIX = "study-buddy:onboarding";
const LEGACY_TUTORIAL_COMPLETED_KEY = "buddy_tutorial_completed";
export const ONBOARDING_REPLAY_EVENT = "study-buddy:onboarding-replay";
export const ONBOARDING_OPEN_MOBILE_MENU_EVENT = "study-buddy:onboarding-open-mobile-menu";
export const ONBOARDING_CLOSE_MOBILE_MENU_EVENT = "study-buddy:onboarding-close-mobile-menu";
export const ONBOARDING_START_QUIZ_SESSION_EVENT = "study-buddy:onboarding-start-quiz-session";

function normalizeOnboardingAudienceKey(userKey: string | number | null | undefined) {
  if (userKey === null || userKey === undefined || userKey === "") {
    return null;
  }

  return String(userKey);
}

function getOnboardingStorageKey(state: "completed" | "dismissed", userKey: string | number) {
  return `${ONBOARDING_STORAGE_PREFIX}:${state}:${String(userKey)}`;
}

function readStoredOnboardingFlag(state: "completed" | "dismissed", userKey: string | number | null | undefined) {
  if (typeof window === "undefined") return true;

  const audienceKey = normalizeOnboardingAudienceKey(userKey);
  if (!audienceKey) {
    return true;
  }

  return window.localStorage.getItem(getOnboardingStorageKey(state, audienceKey)) === "true";
}

function writeStoredOnboardingFlag(state: "completed" | "dismissed", userKey: string | number | null | undefined) {
  if (typeof window === "undefined") return;

  const audienceKey = normalizeOnboardingAudienceKey(userKey);
  if (!audienceKey) {
    return;
  }

  window.localStorage.setItem(getOnboardingStorageKey(state, audienceKey), "true");
}

function clearStoredOnboardingFlag(state: "completed" | "dismissed", userKey: string | number | null | undefined) {
  if (typeof window === "undefined") return;

  const audienceKey = normalizeOnboardingAudienceKey(userKey);
  if (!audienceKey) {
    return;
  }

  window.localStorage.removeItem(getOnboardingStorageKey(state, audienceKey));
}

export function hasCompletedOnboarding(userKey: string | number | null | undefined) {
  return readStoredOnboardingFlag("completed", userKey);
}

export function hasDismissedOnboarding(userKey: string | number | null | undefined) {
  return readStoredOnboardingFlag("dismissed", userKey);
}

export function hasSeenOnboarding(userKey: string | number | null | undefined) {
  return hasCompletedOnboarding(userKey) || hasDismissedOnboarding(userKey);
}

export function markOnboardingSeen(userKey: string | number | null | undefined) {
  if (typeof window === "undefined") return;

  writeStoredOnboardingFlag("completed", userKey);
  clearStoredOnboardingFlag("dismissed", userKey);
  window.localStorage.removeItem(LEGACY_TUTORIAL_COMPLETED_KEY);
}

export function markOnboardingDismissed(userKey: string | number | null | undefined) {
  if (typeof window === "undefined") return;

  writeStoredOnboardingFlag("dismissed", userKey);
}

export function resetOnboardingSeen(userKey: string | number | null | undefined) {
  if (typeof window === "undefined") return;

  clearStoredOnboardingFlag("completed", userKey);
  clearStoredOnboardingFlag("dismissed", userKey);
  window.localStorage.removeItem(LEGACY_TUTORIAL_COMPLETED_KEY);
}

export function requestOnboardingReplay() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(ONBOARDING_REPLAY_EVENT));
}
