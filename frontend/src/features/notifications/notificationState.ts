const READ_NOTIFICATION_IDS_KEY = "study-buddy:read-notification-ids";
const PERSISTED_IN_APP_NOTIFICATIONS_KEY = "study-buddy:persisted-in-app-notifications";

export type PersistedInAppNotification = {
  awarded: boolean;
  body: string;
  createdAt: string;
  id: string;
  metadata?: {
    cost?: number;
    itemKind?: string;
    itemName?: string;
  };
  reward: number;
  streakCount: number;
  targetUrl: string;
  title: string;
  type: "daily_streak_reward" | "shop_unlock" | "streak_freeze_used";
  userId: string;
};

function readStoredIds(storageKey: string) {
  if (typeof window === "undefined") return new Set<string>();

  try {
    const raw = window.localStorage.getItem(storageKey);
    const parsed = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(parsed) ? parsed.filter((item) => typeof item === "string") : []);
  } catch {
    return new Set<string>();
  }
}

function writeStoredIds(storageKey: string, ids: Set<string>) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(storageKey, JSON.stringify(Array.from(ids).slice(-200)));
}

export function readReadNotificationIds() {
  return readStoredIds(READ_NOTIFICATION_IDS_KEY);
}

export function markNotificationRead(id: string) {
  const ids = readReadNotificationIds();
  ids.add(id);
  writeStoredIds(READ_NOTIFICATION_IDS_KEY, ids);
}

export function isNotificationRead(id: string) {
  return readReadNotificationIds().has(id);
}

export function readPersistedInAppNotifications(userId?: string | number | null): PersistedInAppNotification[] {
  if (typeof window === "undefined") return [];
  try {
    const parsed = JSON.parse(window.localStorage.getItem(PERSISTED_IN_APP_NOTIFICATIONS_KEY) ?? "[]");
    if (!Array.isArray(parsed)) return [];
    const normalizedUserId = userId == null ? null : String(userId);
    return parsed.filter((item): item is PersistedInAppNotification => (
      item
      && typeof item.id === "string"
      && typeof item.userId === "string"
      && (!normalizedUserId || item.userId === normalizedUserId)
    ));
  } catch {
    return [];
  }
}

export function persistInAppNotification(notification: PersistedInAppNotification) {
  if (typeof window === "undefined") return false;
  const existing = readPersistedInAppNotifications();
  const existingIndex = existing.findIndex((item) => item.id === notification.id);
  if (existingIndex >= 0) {
    const current = existing[existingIndex]!;
    if (typeof current.streakCount !== "number") {
      existing[existingIndex] = { ...current, ...notification, createdAt: current.createdAt };
      window.localStorage.setItem(PERSISTED_IN_APP_NOTIFICATIONS_KEY, JSON.stringify(existing.slice(0, 40)));
    }
    return false;
  }
  const next = [notification, ...existing]
    .sort((left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime())
    .slice(0, 40);
  window.localStorage.setItem(PERSISTED_IN_APP_NOTIFICATIONS_KEY, JSON.stringify(next));
  return true;
}
