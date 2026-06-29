import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  createStudyReminder,
  deleteStudyReminder,
  ensureCurrentPushSubscription,
  getNotificationErrorMessage,
  listStudyReminders,
  sendTestNotification,
  updateStudyReminder,
} from "./notificationApi";
import type { StudyReminder } from "./notificationTypes";
import { buildFocusModeUrl, showLocalSystemNotification } from "./webPushService";

export const weekDays = [
  { en: "Monday", id: 1, vi: "Thứ hai" },
  { en: "Tuesday", id: 2, vi: "Thứ ba" },
  { en: "Wednesday", id: 3, vi: "Thứ tư" },
  { en: "Thursday", id: 4, vi: "Thứ năm" },
  { en: "Friday", id: 5, vi: "Thứ sáu" },
  { en: "Saturday", id: 6, vi: "Thứ bảy" },
  { en: "Sunday", id: 7, vi: "Chủ nhật" },
];

export function buildStudyReminderNotificationCopy(
  t: (key: string, params?: Record<string, unknown>) => string,
  withEmoji = false,
) {
  return {
    body: t("notifications.reminder.body"),
    title: t(withEmoji ? "notifications.reminder.titleWithEmoji" : "notifications.reminder.title"),
  };
}

export function useStudyReminders() {
  const { i18n, t } = useTranslation();
  const [reminders, setReminders] = useState<StudyReminder[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [message, setMessage] = useState("");
  const currentLanguage: "en" | "vi" = i18n.language.startsWith("en") ? "en" : "vi";

  const timezone = useMemo(() => Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Ho_Chi_Minh", []);

  async function tryEnsurePushSubscription() {
    try {
      await ensureCurrentPushSubscription();
    } catch {
      // Email and the in-app mailbox still work without browser push.
    }
  }

  const refresh = useCallback(async () => {
    setIsLoading(true);
    try {
      setReminders(await listStudyReminders());
    } catch (error) {
      setMessage(error instanceof Error ? error.message : t("notifications.reminder.errors.load"));
    } finally {
      setIsLoading(false);
    }
  }, [currentLanguage, t]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const saveReminder = useCallback(
    async (payload: { daysOfWeek: number[]; isEnabled: boolean; reminderId?: string; reminderTime: string; timezone: string }) => {
      setMessage("");
      if (!payload.daysOfWeek.length) {
        setMessage(t("notifications.reminder.errors.noDaySelected"));
        return;
      }
      if (payload.isEnabled) {
        await tryEnsurePushSubscription();
      }
      const body = {
        days_of_week: payload.daysOfWeek,
        is_enabled: payload.isEnabled,
        language: currentLanguage,
        reminder_time: payload.reminderTime,
        timezone: payload.timezone,
      };
      const saved = payload.reminderId
        ? await updateStudyReminder(payload.reminderId, body)
        : await createStudyReminder(body);
      setReminders((current) => [saved, ...current.filter((item) => item.id !== saved.id)]);
      setMessage(t("notifications.reminder.saved"));
      return saved;
    },
    [currentLanguage, t],
  );

  const setReminderEnabled = useCallback(async (reminderId: string, isEnabled: boolean) => {
    try {
      if (isEnabled) {
        await tryEnsurePushSubscription();
      }
      const saved = await updateStudyReminder(reminderId, { is_enabled: isEnabled, language: currentLanguage });
      setReminders((current) => current.map((item) => (item.id === reminderId ? saved : item)));
      setMessage(t(isEnabled ? "notifications.reminder.enabled" : "notifications.reminder.disabled"));
      return saved;
    } catch (error) {
      setMessage(getNotificationErrorMessage(error));
      throw error;
    }
  }, [currentLanguage, t]);

  const removeReminder = useCallback(async (reminderId: string) => {
    try {
      await deleteStudyReminder(reminderId);
      setReminders((current) => current.filter((item) => item.id !== reminderId));
      setMessage(t("notifications.reminder.deleted"));
    } catch (error) {
      setMessage(getNotificationErrorMessage(error));
      throw error;
    }
  }, [currentLanguage, t]);

  const triggerTest = useCallback(async () => {
    const result = await sendTestNotification();
    const reminderId = result.reminderId || `test-${Date.now()}`;
    const targetUrl = buildFocusModeUrl(reminderId);
    const inAppCopy = buildStudyReminderNotificationCopy(t);
    const systemCopy = buildStudyReminderNotificationCopy(t, true);
    window.dispatchEvent(
      new CustomEvent("study-buddy:in-app-notification", {
        detail: {
          body: inAppCopy.body,
          createdAt: new Date().toISOString(),
          id: reminderId,
          reminderId,
          targetUrl,
          title: inAppCopy.title,
          type: "daily_study_reminder",
        },
      }),
    );
    await showLocalSystemNotification({
      body: systemCopy.body,
      forceWindowNotification: true,
      reminderId,
      targetUrl,
      title: systemCopy.title,
    }).catch(() => undefined);
    setMessage(t("notifications.reminder.testSent"));
  }, [currentLanguage, t]);

  return {
    isLoading,
    message,
    refresh,
    reminders,
    removeReminder,
    saveReminder,
    setReminderEnabled,
    timezone,
    triggerTest,
  };
}
