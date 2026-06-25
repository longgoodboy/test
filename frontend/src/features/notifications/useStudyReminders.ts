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

export function useStudyReminders() {
  const { i18n } = useTranslation();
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
      setMessage(error instanceof Error ? error.message : currentLanguage === "en" ? "Could not load study reminders." : "Không tải được lịch nhắc.");
    } finally {
      setIsLoading(false);
    }
  }, [currentLanguage]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const saveReminder = useCallback(
    async (payload: { daysOfWeek: number[]; isEnabled: boolean; reminderId?: string; reminderTime: string; timezone: string }) => {
      setMessage("");
      if (!payload.daysOfWeek.length) {
        setMessage(currentLanguage === "en" ? "Please choose at least one day of the week." : "Hãy chọn ít nhất một ngày trong tuần.");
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
      setMessage(currentLanguage === "en" ? "Study reminder saved." : "Đã lưu lịch nhắc học.");
      return saved;
    },
    [currentLanguage],
  );

  const setReminderEnabled = useCallback(async (reminderId: string, isEnabled: boolean) => {
    try {
      if (isEnabled) {
        await tryEnsurePushSubscription();
      }
      const saved = await updateStudyReminder(reminderId, { is_enabled: isEnabled, language: currentLanguage });
      setReminders((current) => current.map((item) => (item.id === reminderId ? saved : item)));
      setMessage(isEnabled ? (currentLanguage === "en" ? "Study reminder enabled." : "Đã bật lịch nhắc học.") : (currentLanguage === "en" ? "Study reminder disabled." : "Đã tắt lịch nhắc học."));
      return saved;
    } catch (error) {
      setMessage(getNotificationErrorMessage(error));
      throw error;
    }
  }, [currentLanguage]);

  const removeReminder = useCallback(async (reminderId: string) => {
    try {
      await deleteStudyReminder(reminderId);
      setReminders((current) => current.filter((item) => item.id !== reminderId));
      setMessage(currentLanguage === "en" ? "Study reminder deleted." : "Đã xóa lịch nhắc học.");
    } catch (error) {
      setMessage(getNotificationErrorMessage(error));
      throw error;
    }
  }, [currentLanguage]);

  const triggerTest = useCallback(async () => {
    const result = await sendTestNotification();
    const reminderId = result.reminderId || `test-${Date.now()}`;
    const targetUrl = buildFocusModeUrl(reminderId);
    const body = currentLanguage === "en" ? "Buddy is waiting for you. Start a short focus session now!" : "Buddy đang chờ bạn. Bắt đầu một phiên tập trung ngắn nhé!";
    const title = currentLanguage === "en" ? "It's study time!" : "Đến giờ học rồi!";
    window.dispatchEvent(
      new CustomEvent("study-buddy:in-app-notification", {
        detail: {
          body,
          createdAt: new Date().toISOString(),
          id: reminderId,
          reminderId,
          targetUrl,
          title,
          type: "daily_study_reminder",
        },
      }),
    );
    await showLocalSystemNotification({
      body: currentLanguage === "en" ? "Buddy is waiting for you. Start a short focus session now!" : "Buddy đang chờ bạn. Bắt đầu một phiên tập trung ngắn nhé!",
      forceWindowNotification: true,
      reminderId,
      targetUrl,
      title: currentLanguage === "en" ? "It's study time! 📚" : "Đến giờ học rồi! 📚",
    }).catch(() => undefined);
    setMessage(currentLanguage === "en" ? "Test notification sent." : "Đã gửi thông báo thử.");
  }, [currentLanguage]);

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
