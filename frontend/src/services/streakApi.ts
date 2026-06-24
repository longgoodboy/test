import { persistInAppNotification } from "../features/notifications/notificationState";
import { apiClient } from "./apiClient";
import type { ApiUser } from "./types";

export async function updateStreakSettings(payload: { goalDays?: number; autoApplyFreeze?: boolean }) {
  const response = await apiClient.patch<ApiUser>("/users/me/streak-settings", payload);
  return response.data;
}

export async function purchaseStreakFreeze() {
  const response = await apiClient.post<ApiUser>("/users/me/streak-freezes/purchase");
  return response.data;
}

export function emitStreakFreezePurchasedNotification(params: { cost: number; userId?: string | number | null }) {
  if (typeof window === "undefined") return;
  const userId = String(params.userId ?? "current-user");
  const detail = {
    awarded: false,
    body: `Streak shield purchased for ${params.cost} coins.`,
    createdAt: new Date().toISOString(),
    id: `streak-freeze-purchased:${userId}:${Date.now()}`,
    metadata: {
      cost: params.cost,
      itemKind: "streak_freeze",
      itemName: "streak_freeze",
    },
    reward: 0,
    streakCount: 0,
    targetUrl: "/profile",
    title: "Streak shield purchased",
    type: "shop_unlock" as const,
    userId,
  };
  persistInAppNotification(detail);
  window.dispatchEvent(new CustomEvent("study-buddy:in-app-notification", { detail }));
}
