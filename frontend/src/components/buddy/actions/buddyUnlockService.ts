import { BUDDY_ACTIONS_REGISTRY, DEFAULT_QUICK_ACTION_SLOTS, type BuddyActionDefinition } from "./buddyActionsRegistry";

export type BuddyUnlockProgress = {
  level?: number;
  streak?: number;
  coins?: number;
  quizCompleted?: number;
  completedQuestIds?: string[];
  achievementIds?: string[];
  ownedModelIds?: string[];
};

const UNLOCKED_KEY = "study-buddy:unlocked-actions:v1";
const QUICK_SLOTS_KEY = "study-buddy:quick-action-slots:v1";
const AUTO_ACTIONS_KEY = "study-buddy:auto-actions:v1";

function prioritizePose(actionIds: string[]): string[] {
  const unique = [...new Set(actionIds)];
  const poseIndex = unique.indexOf("pose");
  if (poseIndex <= 0) return unique;
  const [pose] = unique.splice(poseIndex, 1);
  return [pose, ...unique];
}

function readIds(key: string): string[] {
  if (typeof window === "undefined") return [];
  try {
    const value = JSON.parse(window.localStorage.getItem(key) ?? "[]");
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
}

function writeIds(key: string, ids: string[]) {
  if (typeof window !== "undefined") window.localStorage.setItem(key, JSON.stringify([...new Set(ids)]));
}

export function meetsBuddyActionUnlock(action: BuddyActionDefinition, progress: BuddyUnlockProgress): boolean {
  switch (action.unlockType) {
    case "default": return true;
    case "level": return (progress.level ?? 1) >= (action.requiredLevel ?? Infinity);
    case "streak": return (progress.streak ?? 0) >= (action.requiredStreak ?? Infinity);
    case "coin": return (progress.coins ?? 0) >= (action.requiredCoins ?? Infinity);
    case "quest": {
      if (action.requiredQuestId === "first_quiz") return (progress.quizCompleted ?? 0) >= 1;
      if (action.requiredQuestId === "ten_quizzes") return (progress.quizCompleted ?? 0) >= 10;
      return progress.completedQuestIds?.includes(action.requiredQuestId ?? "") ?? false;
    }
    case "achievement": return progress.achievementIds?.includes(action.requiredAchievementId ?? "") ?? false;
    case "model": return progress.ownedModelIds?.includes(action.requiredModelId ?? "") ?? false;
    default: return false;
  }
}

export function syncUnlockedBuddyActions(progress: BuddyUnlockProgress) {
  const current = new Set(readIds(UNLOCKED_KEY));
  const newlyUnlocked: string[] = [];
  BUDDY_ACTIONS_REGISTRY.forEach((action) => {
    if (meetsBuddyActionUnlock(action, progress) && !current.has(action.id)) {
      current.add(action.id);
      newlyUnlocked.push(action.id);
    }
  });
  writeIds(UNLOCKED_KEY, [...current]);
  return { unlockedActions: [...current], newlyUnlocked };
}

export function getUnlockedBuddyActions(progress: BuddyUnlockProgress): string[] {
  return syncUnlockedBuddyActions(progress).unlockedActions;
}

export function getBuddyQuickActionSlots(): string[] {
  const stored = prioritizePose(readIds(QUICK_SLOTS_KEY)).slice(0, 4);
  return stored.length === 4 ? stored : DEFAULT_QUICK_ACTION_SLOTS;
}

export function saveBuddyQuickActionSlots(actionIds: string[]) {
  writeIds(QUICK_SLOTS_KEY, prioritizePose(actionIds).slice(0, 4));
}

export function getBuddyAutoActionsEnabled(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(AUTO_ACTIONS_KEY) === "true";
  } catch {
    return false;
  }
}

export function saveBuddyAutoActionsEnabled(enabled: boolean) {
  if (typeof window !== "undefined") window.localStorage.setItem(AUTO_ACTIONS_KEY, String(enabled));
}

export function getBuddyUnlockDescriptionKey(action: BuddyActionDefinition): string {
  if (action.unlockType === "quest" && action.requiredQuestId === "first_quiz") return "buddy.actions.unlock.firstQuiz";
  if (action.unlockType === "quest" && action.requiredQuestId === "ten_quizzes") return "buddy.actions.unlock.tenQuizzes";
  if (action.unlockType === "model") return "buddy.actions.unlock.model";
  return `buddy.actions.unlock.${action.unlockType}`;
}
