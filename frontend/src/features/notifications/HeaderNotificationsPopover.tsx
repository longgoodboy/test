import { Bell, Flame, Gift, Shield, Sparkles } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../auth/AuthContext";
import { invalidateRecentNotificationsCache, listRecentNotifications } from "./notificationApi";
import { USER_NOTIFICATIONS_UPDATED_EVENT } from "./notificationEvents";
import { isNotificationRead, markNotificationRead, readPersistedInAppNotifications, readReadNotificationIds } from "./notificationState";
import type { RecentNotification } from "./notificationTypes";

type HeaderNotificationEvent = {
  awarded?: boolean;
  body: string;
  createdAt?: string;
  id: string;
  metadata?: {
    cost?: number;
    itemKind?: string;
    itemName?: string;
  };
  reminderId?: string;
  reward?: number;
  streakCount?: number;
  targetUrl: string;
  title: string;
  type?: "daily_streak_reward" | "daily_study_reminder" | "shop_unlock" | "streak_freeze_used";
  userId?: string;
};

function localizeNotificationCopy(
  detail: HeaderNotificationEvent,
  t: (key: string, params?: Record<string, unknown>) => string,
) {
  if (detail.type === "daily_streak_reward" && typeof detail.streakCount === "number") {
    return {
      ...detail,
      body: detail.awarded
        ? t("notifications.streak.rewardBody", { coins: detail.reward ?? 0, count: detail.streakCount })
        : t("notifications.streak.maintainedBody", { count: detail.streakCount }),
      title: t("notifications.streak.title"),
    };
  }
  if (detail.type === "streak_freeze_used" && typeof detail.streakCount === "number") {
    return {
      ...detail,
      body: t("notifications.streak.freezeProtectedBody", { count: detail.streakCount }),
      title: t("notifications.streak.freezeProtectedTitle"),
    };
  }
  if (detail.type === "shop_unlock" && detail.metadata?.itemKind === "streak_freeze") {
    return {
      ...detail,
      body: t("notifications.streak.freezePurchasedBody", { cost: detail.metadata.cost ?? 0 }),
      title: t("notifications.streak.freezePurchasedTitle"),
    };
  }
  if (detail.type === "shop_unlock") {
    const rawItemKind = detail.metadata?.itemKind ?? "background";
    const itemKind =
      rawItemKind === "background" || rawItemKind === "buddy" || rawItemKind === "model" || rawItemKind === "streak_freeze"
        ? rawItemKind
        : "background";
    const localizedItemName =
      detail.metadata?.itemName && detail.metadata.itemName !== "streak_freeze"
        ? detail.metadata.itemName
        : t(`notifications.unlock.kind.${itemKind}`);
    return {
      ...detail,
      body: t("notifications.unlock.description", { itemKind: t(`notifications.unlock.kind.${itemKind}`) }),
      title: t("notifications.unlock.congrats", { itemName: localizedItemName }),
    };
  }
  if (detail.type === "daily_study_reminder") {
    return {
      ...detail,
      body: t("notifications.reminder.body"),
      title: t("notifications.reminder.titleWithEmoji"),
    };
  }
  return detail;
}

function formatRelativeTime(value: string | null | undefined, language: string, justNowLabel: string) {
  if (!value) return justNowLabel;

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return justNowLabel;

  const diffMs = date.getTime() - Date.now();
  const diffMinutes = Math.round(diffMs / 60000);
  const formatter = new Intl.RelativeTimeFormat(language, { numeric: "auto" });

  if (Math.abs(diffMinutes) < 60) return formatter.format(diffMinutes, "minute");
  const diffHours = Math.round(diffMinutes / 60);
  if (Math.abs(diffHours) < 24) return formatter.format(diffHours, "hour");
  const diffDays = Math.round(diffHours / 24);
  return formatter.format(diffDays, "day");
}

function NotificationIcon({ type }: { type: string }) {
  if (type === "daily_streak_reward") {
    return (
      <div className="grid h-10 w-10 place-items-center rounded-2xl bg-gradient-to-br from-orange-400 to-rose-500 text-white shadow-sm">
        <Flame size={18} />
      </div>
    );
  }

  if (type === "shop_unlock") {
    return (
      <div className="grid h-10 w-10 place-items-center rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-sm">
        <Gift size={18} />
      </div>
    );
  }

  if (type === "streak_freeze_used") {
    return (
      <div className="grid h-10 w-10 place-items-center rounded-2xl bg-gradient-to-br from-violet-500 to-indigo-500 text-white shadow-sm">
        <Shield size={18} />
      </div>
    );
  }

  return (
    <div className="grid h-10 w-10 place-items-center rounded-2xl bg-gradient-to-br from-sky-400 to-indigo-500 text-white shadow-sm">
      <Sparkles size={18} />
    </div>
  );
}

function buildLocalReminderNotification(detail: HeaderNotificationEvent): RecentNotification {
  const createdAt = detail.createdAt || new Date().toISOString();

  return {
    eventType:
      detail.type === "daily_streak_reward"
        ? "DAILY_STREAK_REWARD"
        : detail.type === "shop_unlock"
          ? "SHOP_UNLOCK"
          : detail.type === "streak_freeze_used"
            ? "STREAK_FREEZE_USED"
            : "DAILY_STUDY_REMINDER",
    id: `local-notification:${detail.id}`,
    payload: {
      body: detail.body,
      createdAt,
      metadata: detail.metadata,
      reminderId: detail.reminderId,
      targetUrl: detail.targetUrl || "/buddy-room?mode=focus&source=study_reminder",
      title: detail.title,
      type: detail.type ?? "daily_study_reminder",
    },
    processedAt: createdAt,
    status: "stored",
  };
}

function getNotificationTimestamp(notification: RecentNotification) {
  const value = notification.payload.createdAt || notification.processedAt;
  const timestamp = value ? new Date(value).getTime() : 0;
  return Number.isNaN(timestamp) ? 0 : timestamp;
}

function getNotificationSignature(notification: RecentNotification) {
  const createdAt = notification.payload.createdAt || notification.processedAt || "";
  return [
    notification.payload.type,
    notification.payload.title,
    notification.payload.body,
    notification.payload.targetUrl,
    notification.payload.reminderId || "",
    createdAt,
  ].join("::");
}

function dedupeNotifications(items: RecentNotification[]) {
  const seenIds = new Set<string>();
  const seenSignatures = new Set<string>();
  const next: RecentNotification[] = [];

  for (const item of items.sort((left, right) => getNotificationTimestamp(right) - getNotificationTimestamp(left))) {
    const signature = getNotificationSignature(item);
    if (seenIds.has(item.id) || seenSignatures.has(signature)) continue;
    seenIds.add(item.id);
    seenSignatures.add(signature);
    next.push(item);
  }

  return next;
}

export function HeaderNotificationsPopover() {
  const { t, i18n } = useTranslation();
  const { mode, user } = useAuth();
  const navigate = useNavigate();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const hasFetchedRef = useRef(false);
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState<RecentNotification[]>([]);
  const [readIds, setReadIds] = useState<Set<string>>(() => readReadNotificationIds());

  function localizeNotification(detail: HeaderNotificationEvent): HeaderNotificationEvent {
    return localizeNotificationCopy(detail, t);
  }

  function localizeRecentNotification(notification: RecentNotification): RecentNotification {
    const localized = localizeNotificationCopy(
      {
        awarded: false,
        body: notification.payload.body,
        createdAt: notification.payload.createdAt,
        id: notification.id,
        metadata: notification.payload.metadata,
        reminderId: notification.payload.reminderId,
        streakCount: notification.payload.type === "streak_freeze_used" ? 0 : undefined,
        targetUrl: notification.payload.targetUrl,
        title: notification.payload.title,
        type: notification.payload.type,
      },
      t,
    );
    return {
      ...notification,
      payload: {
        ...notification.payload,
        body: localized.body,
        title: localized.title,
      },
    };
  }

  const refreshNotifications = useCallback(async (options?: { force?: boolean }) => {
    if (mode !== "authenticated" || !user?.id) {
      setNotifications([]);
      hasFetchedRef.current = false;
      return;
    }
    if (!options?.force && hasFetchedRef.current) {
      return;
    }

    try {
      const nextNotifications = await listRecentNotifications();
      hasFetchedRef.current = true;
      setReadIds(readReadNotificationIds());
      setNotifications((current) => {
        const localNotifications = current.filter((item) => item.id.startsWith("local-notification:"));
        const persistedNotifications = readPersistedInAppNotifications(user?.id)
          .map((item) => buildLocalReminderNotification(localizeNotification(item)));
        return dedupeNotifications([...persistedNotifications, ...localNotifications, ...nextNotifications.map(localizeRecentNotification)]);
      });
    } catch {
      // Header bell should stay quiet if notifications cannot be loaded.
    }
  }, [mode, t, user?.id]);

  useEffect(() => {
    hasFetchedRef.current = false;
    void refreshNotifications();
  }, [i18n.language, mode, refreshNotifications, user?.id]);

  useEffect(() => {
    if (!isOpen) return;
    invalidateRecentNotificationsCache();
    void refreshNotifications({ force: true });
  }, [isOpen, refreshNotifications]);

  useEffect(() => {
    if (mode !== "authenticated") return undefined;

    function handleInAppNotification(event: Event) {
      const detail = (event as CustomEvent<HeaderNotificationEvent>).detail;
      if (!detail) return;

      const localNotification = buildLocalReminderNotification(localizeNotification(detail));
      if (isNotificationRead(localNotification.id)) {
        return;
      }
      setNotifications((current) => {
        const withoutDuplicate = current.filter(
          (item) => item.id !== localNotification.id && getNotificationSignature(item) !== getNotificationSignature(localNotification),
        );
        return dedupeNotifications([localNotification, ...withoutDuplicate]);
      });
      setIsOpen(true);
    }

    const handleRefresh = () => {
      invalidateRecentNotificationsCache();
      hasFetchedRef.current = false;
      void refreshNotifications({ force: true });
    };

    window.addEventListener("study-buddy:in-app-notification", handleInAppNotification);
    window.addEventListener(USER_NOTIFICATIONS_UPDATED_EVENT, handleRefresh);

    return () => {
      window.removeEventListener("study-buddy:in-app-notification", handleInAppNotification);
      window.removeEventListener(USER_NOTIFICATIONS_UPDATED_EVENT, handleRefresh);
    };
  }, [refreshNotifications, t]);

  useEffect(() => {
    if (!isOpen) return undefined;

    function handlePointerDown(event: MouseEvent) {
      if (!containerRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    }

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  const visibleNotifications = useMemo(() => notifications.slice(0, 8), [notifications]);
  const unreadCount = useMemo(
    () => visibleNotifications.filter((notification) => !readIds.has(notification.id)).length,
    [readIds, visibleNotifications],
  );

  function handleMarkAllRead() {
    visibleNotifications.forEach((notification) => {
      markNotificationRead(notification.id);
    });
    setReadIds(readReadNotificationIds());
  }

  if (mode !== "authenticated") return null;

  return (
    <div className="relative" data-onboarding="notifications-entry" ref={containerRef}>
      <button
        className="relative grid h-10 w-10 place-items-center rounded-xl border border-border bg-card/92 text-muted-foreground shadow-sm transition hover:-translate-y-0.5 hover:text-foreground sm:h-12 sm:w-12"
        onClick={() => setIsOpen((current) => !current)}
        title={t("notifications.title")}
        type="button"
      >
        <Bell size={18} />
        {unreadCount > 0 ? (
          <span className="absolute right-1.5 top-1.5 grid h-4 min-w-4 place-items-center rounded-full border border-card bg-rose-500 px-1 text-[9px] font-black leading-none text-white shadow-sm">
            {Math.min(unreadCount, 9)}
          </span>
        ) : null}
      </button>

      {isOpen ? (
        <div className="fixed left-3 right-3 top-16 z-50 overflow-hidden rounded-[1.35rem] border border-slate-200/85 bg-white p-3.5 text-card-foreground shadow-[0_22px_60px_rgba(15,23,42,0.24)] sm:absolute sm:left-auto sm:right-0 sm:top-full sm:mt-3 sm:w-[min(26rem,calc(100vw-2rem))] sm:rounded-[1.6rem] sm:p-4 dark:border-slate-700/70 dark:bg-[radial-gradient(circle_at_top,rgba(99,102,241,0.08),transparent_38%),linear-gradient(180deg,rgba(15,23,42,0.98),rgba(17,24,39,0.96))] dark:shadow-[0_22px_60px_rgba(2,6,23,0.48)]">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-xs font-black uppercase tracking-[0.14em] text-muted-foreground">{t("notifications.title")}</p>
              <h3 className="mt-1 text-base font-black text-foreground sm:text-lg">{t("notifications.recentUpdates")}</h3>
            </div>
            <div className="flex w-full flex-wrap items-center justify-between gap-2 sm:w-auto sm:justify-end">
              {visibleNotifications.length >= 2 ? (
                  <button
                    className="min-w-0 rounded-full border border-border/70 bg-muted px-3 py-1 text-xs font-black text-muted-foreground transition hover:border-primary/30 hover:bg-primary/10 hover:text-foreground"
                    onClick={handleMarkAllRead}
                    type="button"
                  >
                  {t("notifications.markAllRead")}
                </button>
              ) : null}
              <span className="rounded-full bg-muted px-3 py-1 text-xs font-black text-muted-foreground">{unreadCount}</span>
            </div>
          </div>

          <div className="mt-4 max-h-[calc(100dvh-7rem)] space-y-3 overflow-y-auto pr-1 sm:max-h-[26rem]">
            {visibleNotifications.length === 0 ? (
              <div className="rounded-[1.2rem] border border-dashed border-border bg-muted/40 px-4 py-6 text-center">
                <p className="text-sm font-semibold text-muted-foreground">{t("notifications.empty")}</p>
              </div>
            ) : (
              visibleNotifications.map((notification) => {
                const isRead = readIds.has(notification.id) || isNotificationRead(notification.id);

                return (
                  <button
                    className={`flex w-full min-w-0 items-start gap-3 rounded-[1.25rem] border p-3 text-left transition ${
                      isRead
                        ? "border-border/70 bg-muted/35 opacity-90 hover:border-primary/20 hover:bg-muted/45 dark:border-slate-700/70 dark:bg-white/[0.04] dark:hover:bg-white/[0.06]"
                        : "border-primary/15 bg-slate-50 hover:border-primary/30 hover:bg-slate-100 dark:border-violet-400/20 dark:bg-[linear-gradient(180deg,rgba(30,41,59,0.92),rgba(15,23,42,0.96))] dark:hover:border-violet-300/30 dark:hover:bg-[linear-gradient(180deg,rgba(37,51,74,0.96),rgba(15,23,42,0.98))]"
                    }`}
                    key={notification.id}
                    onClick={() => {
                      markNotificationRead(notification.id);
                      setReadIds(readReadNotificationIds());
                      setIsOpen(false);
                      navigate(notification.payload.targetUrl || "/dashboard");
                    }}
                    type="button"
                  >
                    <NotificationIcon type={notification.payload.type} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-col gap-1.5 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="min-w-0 text-sm font-black text-foreground">{notification.payload.title}</p>
                            {!isRead ? <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-sky-500" /> : null}
                          </div>
                        </div>
                        <span className="shrink-0 text-[11px] font-bold text-muted-foreground">
                          {formatRelativeTime(notification.payload.createdAt || notification.processedAt, i18n.language === "vi" ? "vi" : "en", t("notifications.justNow"))}
                        </span>
                      </div>
                      <p className="mt-1 text-sm leading-6 text-muted-foreground">{notification.payload.body}</p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
