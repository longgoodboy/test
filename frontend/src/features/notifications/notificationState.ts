const READ_NOTIFICATION_IDS_KEY = "study-buddy:read-notification-ids";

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
