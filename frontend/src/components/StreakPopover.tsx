import { Flame, Loader2, Lock, Shield, ShoppingBag } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { useUserStats } from "../features/user-stats/UserStatsProvider";
import { emitStreakFreezePurchasedNotification, purchaseStreakFreeze, updateStreakSettings } from "../services/streakApi";
import type { ApiUser } from "../services/types";

const weekLabels = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];

function getCurrentUtcWeekdayIndex() {
  const utcDay = new Date().getUTCDay();
  return utcDay === 0 ? 6 : utcDay - 1;
}

function buildWeekProgress(streak: number) {
  const normalizedStreak = Math.max(0, streak);
  const currentIndex = getCurrentUtcWeekdayIndex();
  const completedCount = Math.min(7, normalizedStreak);
  const completed = new Set<number>();

  for (let offset = 0; offset < completedCount; offset += 1) {
    const dayIndex = (currentIndex - offset + 7) % 7;
    completed.add(dayIndex);
  }

  return weekLabels.map((label, index) => ({
    completed: completed.has(index),
    isToday: index === currentIndex,
    label,
  }));
}

export function StreakPopover({ stats }: { stats: ApiUser | null }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { applyStatsSnapshot } = useUserStats();
  const [isSaving, setIsSaving] = useState(false);
  const streak = stats?.streak ?? 0;
  const streakGoal = stats?.streakGoal ?? 7;
  const streakFreezes = stats?.streakFreezes ?? 0;
  const streakFreezeNextCost = stats?.streakFreezeNextCost ?? 200;
  const streakFreezeAutoApply = stats?.streakFreezeAutoApply ?? true;
  const controlsDisabled = isSaving || !stats;
  const weekProgress = buildWeekProgress(streak);
  const progressWidth = `${Math.max((Math.min(streak, streakGoal) / Math.max(streakGoal, 1)) * 100, streak > 0 ? 14 : 0)}%`;

  async function handleToggleAutoApply() {
    if (controlsDisabled) return;
    setIsSaving(true);
    try {
      const nextStats = await updateStreakSettings({ autoApplyFreeze: !streakFreezeAutoApply });
      applyStatsSnapshot(nextStats);
    } finally {
      setIsSaving(false);
    }
  }

  async function handleBuyFreeze() {
    if (controlsDisabled) return;
    setIsSaving(true);
    try {
      const nextStats = await purchaseStreakFreeze();
      applyStatsSnapshot(nextStats);
      emitStreakFreezePurchasedNotification({ cost: streakFreezeNextCost, userId: user?.id });
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="absolute right-0 top-full z-50 mt-3 w-[min(340px,calc(100vw-2rem))] max-w-[calc(100vw-2rem)] overflow-hidden rounded-[28px] border border-border/70 bg-card p-4 text-card-foreground shadow-[0_18px_48px_rgba(15,23,42,0.18)]">
      <div className="flex items-start gap-3">
        <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-orange-500/12 text-orange-500 dark:text-orange-300">
          <Flame size={22} />
        </div>
        <div className="min-w-0">
          <p className="text-xl font-black text-foreground">{t("streak.title", { count: streak })}</p>
          <p className="mt-1 text-sm font-semibold leading-6 text-muted-foreground">{t("streak.description")}</p>
        </div>
      </div>

      <div className="mt-4">
        <div className="flex items-center justify-between px-1 text-[11px] font-black uppercase tracking-[0.08em] text-muted-foreground">
          {weekProgress.map((day) => (
            <span key={day.label}>{day.label}</span>
          ))}
        </div>

        <div className="relative mt-3 rounded-full bg-muted px-3 py-4">
          <div className="absolute left-3 right-3 top-1/2 h-2 -translate-y-1/2 rounded-full bg-border/80" />
          <div
            className="absolute left-3 top-1/2 h-2 -translate-y-1/2 rounded-full bg-gradient-to-r from-orange-400 to-amber-400"
            style={{ width: `calc(${progressWidth} - 24px)` }}
          />
          <div className="relative z-10 flex items-center justify-between">
            {weekProgress.map((day) => (
              <div className="flex w-8 flex-col items-center gap-2" key={day.label}>
                <div
                  className={`grid h-8 w-8 place-items-center rounded-full border-2 text-xs transition ${
                    day.completed
                      ? "border-orange-400 bg-orange-500 text-white shadow-[0_10px_20px_rgba(249,115,22,0.28)]"
                      : day.isToday
                        ? "border-orange-300 bg-card text-orange-400"
                        : "border-border bg-card text-muted-foreground"
                  }`}
                >
                  {day.completed || day.isToday ? <Flame size={15} /> : <span className="h-2.5 w-2.5 rounded-full bg-border" />}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <div className="rounded-[22px] border border-border/70 bg-muted/50 p-4">
          <p className="text-[11px] font-black uppercase tracking-[0.12em] text-muted-foreground">{t("streak.goalLabel")}</p>
          <p className="mt-2 text-lg font-black text-foreground">{t("streak.goalValue", { count: streakGoal })}</p>
          <p className="mt-1 text-xs font-semibold text-muted-foreground">{t("streak.goalHint")}</p>
        </div>
        <div className="rounded-[22px] border border-border/70 bg-muted/50 p-4">
          <p className="text-[11px] font-black uppercase tracking-[0.12em] text-muted-foreground">{t("streak.freezeLabel")}</p>
          <p className="mt-2 text-lg font-black text-foreground">{t("streak.freezeCount", { count: streakFreezes })}</p>
          <p className="mt-1 text-xs font-semibold text-muted-foreground">{t("streak.freezeHint")}</p>
        </div>
      </div>

      <div className="mt-5 rounded-[24px] border border-border/70 bg-muted/50 p-4">
        <div className="flex items-start gap-3">
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-background text-muted-foreground shadow-sm">
            <Lock size={18} />
          </div>
          <div>
            <p className="text-sm font-black text-foreground">{t("streak.clubTitle")}</p>
            <p className="mt-1 text-sm font-semibold leading-6 text-muted-foreground">{t("streak.clubDescription")}</p>
          </div>
        </div>
      </div>

      <div className="mt-5 space-y-3">
        <button className="secondary-button w-full justify-center" disabled={controlsDisabled} onClick={handleToggleAutoApply} type="button">
          {isSaving ? <Loader2 className="animate-spin" size={16} /> : <Shield size={16} />}
          {streakFreezeAutoApply ? t("streak.autoApplyOn") : t("streak.autoApplyOff")}
        </button>
        <button className="secondary-button w-full justify-center" disabled={controlsDisabled || streakFreezes >= 2} onClick={handleBuyFreeze} type="button">
          {isSaving ? <Loader2 className="animate-spin" size={16} /> : <ShoppingBag size={16} />}
          {t("streak.buyFreeze", { cost: streakFreezeNextCost })}
        </button>
      </div>

      <Link
        className="mt-5 inline-flex h-12 w-full items-center justify-center rounded-2xl bg-emerald-500 text-sm font-black uppercase tracking-[0.06em] text-white transition hover:bg-emerald-600"
        to="/profile"
      >
        {t("streak.manage")}
      </Link>
    </div>
  );
}
