import axios from "axios";
import { persistInAppNotification } from "../features/notifications/notificationState";
import type { DailyCheckInStatus } from "./types";

export const AUTH_TOKEN_KEY = "study_learn_access_token";
export const AUTH_UNAUTHORIZED_EVENT = "study-learn:unauthorized";
const DEFAULT_API_BASE_URL = import.meta.env.PROD ? "/api/v1" : "http://localhost:8000";

export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL ?? DEFAULT_API_BASE_URL,
  timeout: 60000,
});

export function isCanceledRequestError(error: unknown) {
  return axios.isCancel(error) || (axios.isAxiosError(error) && error.code === "ERR_CANCELED");
}

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem(AUTH_TOKEN_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => {
    if (response.data && typeof response.data === "object" && "success" in response.data && "data" in response.data) {
      response.data = response.data.data;
    }
    const dailyCheckIn = (response.data as { dailyCheckIn?: DailyCheckInStatus } | undefined)?.dailyCheckIn;
    if (dailyCheckIn && dailyCheckIn.shouldNotify && dailyCheckIn.streakCount > 0 && typeof window !== "undefined") {
      const responseUser = response.data as { id?: string | number; user?: { id?: string | number } } | undefined;
      const userId = String(responseUser?.user?.id ?? responseUser?.id ?? "current-user");
      const isFreezeNotice = Boolean(dailyCheckIn.streakFreezeUsed);
      const isEnglish = window.localStorage.getItem("buddy-study-language") === "en";
      const detail = {
        awarded: dailyCheckIn.awarded,
        body: isFreezeNotice
          ? isEnglish
            ? `Your ${dailyCheckIn.streakCount}-day streak was protected successfully.`
            : `Streak ${dailyCheckIn.streakCount} ngày đã được bảo vệ thành công.`
          : isEnglish
            ? `You kept a ${dailyCheckIn.streakCount}-day streak and earned +${dailyCheckIn.reward} coins!`
            : `Bạn đã giữ streak ${dailyCheckIn.streakCount} ngày và nhận +${dailyCheckIn.reward} xu!`,
        createdAt: new Date().toISOString(),
        id: `daily-streak:${userId}:${dailyCheckIn.checkedInDate}:${isFreezeNotice ? "freeze" : "reward"}`,
        reward: dailyCheckIn.reward,
        streakCount: dailyCheckIn.streakCount,
        targetUrl: "/dashboard",
        title: isFreezeNotice
          ? isEnglish
            ? "Streak protected"
            : "Bảo vệ streak thành công"
          : isEnglish
            ? "Daily streak reward"
            : "Thưởng streak hằng ngày",
        type: isFreezeNotice ? ("streak_freeze_used" as const) : ("daily_streak_reward" as const),
        userId,
      };
      if (persistInAppNotification(detail)) {
        window.dispatchEvent(
          new CustomEvent("study-buddy:in-app-notification", {
            detail,
          }),
        );
      }
    }
    return response;
  },
  (error) => {
    if (error?.response?.status === 401 && typeof window !== "undefined") {
      window.dispatchEvent(new Event(AUTH_UNAUTHORIZED_EVENT));
    }
    return Promise.reject(error);
  },
);
