import { Award, Sparkles, X } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "../../auth/AuthContext";
import { apiClient } from "../../services/apiClient";
import type { ApiUser } from "../../services/types";
import { USER_STATS_UPDATED_EVENT } from "../../services/userStatsEvents";

const USER_STATS_CACHE_KEY = "study-buddy-user-stats-cache";
const USER_STATS_REFRESH_COOLDOWN_MS = 15000;

type LevelUpState = {
  level: number;
  nextLevelXp: number;
  xp: number;
};

type UserStatsSnapshot = Pick<
  ApiUser,
  "accuracy" | "coins" | "level" | "nextLevelXp" | "quizCompleted" | "streak" | "streakFreezeAutoApply" | "streakFreezeNextCost" | "streakFreezePurchaseCount" | "streakFreezes" | "streakGoal" | "streakGoalReached" | "studyTime" | "totalXp" | "xp"
>;

type CachedStatsEnvelope = {
  data: ApiUser;
  timestamp: number;
};

type UserStatsContextValue = {
  applyStatsSnapshot: (nextStats: UserStatsSnapshot | null, options?: { levelUp?: LevelUpState | null }) => void;
  isLoading: boolean;
  refreshStats: (options?: { silent?: boolean; trigger?: "init" | "event" | "manual" }) => Promise<ApiUser | null>;
  stats: ApiUser | null;
};

const UserStatsContext = createContext<UserStatsContextValue | null>(null);

function readCachedStatsForKey(storageKey: string) {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ApiUser | CachedStatsEnvelope;
    if (parsed && typeof parsed === "object" && "data" in parsed && "timestamp" in parsed) {
      return parsed;
    }
    return { data: parsed as ApiUser, timestamp: 0 } satisfies CachedStatsEnvelope;
  } catch {
    return null;
  }
}

function LevelUpModal({
  onClose,
  open,
  state,
}: {
  onClose: () => void;
  open: boolean;
  state: LevelUpState | null;
}) {
  const { t } = useTranslation();

  return (
    <AnimatePresence>
      {open && state ? (
        <motion.div
          animate={{ opacity: 1 }}
          className="fixed inset-0 z-[100002] grid place-items-center bg-slate-950/18 px-4 backdrop-blur-md dark:bg-slate-950/55"
          exit={{ opacity: 0 }}
          initial={{ opacity: 0 }}
        >
          <motion.div
            animate={{ opacity: 1, scale: 1, y: 0 }}
            className="relative w-full max-w-md overflow-hidden rounded-[1.9rem] border border-slate-300/80 bg-white p-6 text-slate-950 shadow-[0_30px_90px_rgba(15,23,42,0.28)] ring-1 ring-slate-900/10 backdrop-blur-2xl dark:border-white/10 dark:bg-slate-950/88 dark:text-slate-50 dark:shadow-[0_28px_80px_rgba(2,6,23,0.5)] dark:ring-0"
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            initial={{ opacity: 0, scale: 0.94, y: 18 }}
            transition={{ duration: 0.22, ease: "easeOut" }}
          >
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(124,58,237,0.2),transparent_42%),radial-gradient(circle_at_bottom_right,rgba(45,212,191,0.2),transparent_36%)] dark:bg-[radial-gradient(circle_at_top,rgba(168,85,247,0.22),transparent_40%),radial-gradient(circle_at_bottom_right,rgba(59,130,246,0.18),transparent_36%)]" />
            <button
              aria-label={t("levelUp.close")}
              className="absolute right-4 top-4 z-20 grid h-9 w-9 place-items-center rounded-xl border border-slate-300/95 bg-white text-slate-600 shadow-md transition hover:border-slate-400 hover:text-slate-950 dark:border-white/10 dark:bg-slate-900/82 dark:text-slate-300 dark:hover:text-white"
              onClick={onClose}
              type="button"
            >
              <X size={16} />
            </button>

            <div className="relative z-10 text-center">
              <div className="mx-auto grid h-16 w-16 place-items-center rounded-[1.4rem] bg-gradient-to-br from-violet-500 via-fuchsia-500 to-sky-500 text-white shadow-[0_16px_36px_rgba(139,92,246,0.3)]">
                <Award size={28} />
              </div>
              <p className="mt-5 text-xs font-black uppercase tracking-[0.2em] text-violet-600 dark:text-violet-300">{t("levelUp.badge")}</p>
              <h2 className="mt-2 text-3xl font-black text-slate-950 dark:text-white">{t("levelUp.title", { level: state.level })}</h2>
              <p className="mt-3 text-sm font-semibold leading-6 text-slate-600 dark:text-slate-300">{t("levelUp.description")}</p>

              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                <div className="rounded-[1.3rem] border border-slate-300/90 bg-white/92 p-4 text-left shadow-[0_12px_28px_rgba(15,23,42,0.08)] dark:border-white/10 dark:bg-white/8">
                  <p className="text-[11px] font-black uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">{t("common.currentLevel")}</p>
                  <p className="mt-2 text-2xl font-black text-slate-950 dark:text-white">Lv. {state.level}</p>
                </div>
                <div className="rounded-[1.3rem] border border-slate-300/90 bg-white/92 p-4 text-left shadow-[0_12px_28px_rgba(15,23,42,0.08)] dark:border-white/10 dark:bg-white/8">
                  <p className="text-[11px] font-black uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">{t("levelUp.currentXp")}</p>
                  <p className="mt-2 text-2xl font-black text-slate-950 dark:text-white">
                    {state.xp}/{state.nextLevelXp}
                  </p>
                </div>
              </div>

              <button className="primary-button mt-6 w-full justify-center" onClick={onClose} type="button">
                <Sparkles size={18} />
                {t("levelUp.continue")}
              </button>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

export function UserStatsProvider({ children }: { children: ReactNode }) {
  const { mode, user } = useAuth();
  const userStatsCacheKey = user?.id ? `${USER_STATS_CACHE_KEY}:${String(user.id)}` : USER_STATS_CACHE_KEY;
  const initialCachedStats = readCachedStatsForKey(userStatsCacheKey);
  const [stats, setStats] = useState<ApiUser | null>(() => initialCachedStats?.data ?? null);
  const [isLoading, setIsLoading] = useState(false);
  const [levelUpState, setLevelUpState] = useState<LevelUpState | null>(null);
  const previousLevelRef = useRef<number | null>(stats?.level ?? null);
  const lastFetchedAtRef = useRef(initialCachedStats?.timestamp ?? 0);
  const inFlightRefreshRef = useRef<Promise<ApiUser | null> | null>(null);
  const statsRef = useRef<ApiUser | null>(stats);

  const applyStatsSnapshot = useCallback((nextStats: UserStatsSnapshot | null, options?: { levelUp?: LevelUpState | null }) => {
    if (!nextStats) return;

    setStats((current) => {
      const merged = {
        id: current?.id ?? null,
        email: current?.email ?? "",
        role: current?.role ?? "student",
        ...current,
        ...nextStats,
      };
      if (typeof window !== "undefined" && merged.id) {
        window.localStorage.setItem(
          `${USER_STATS_CACHE_KEY}:${String(merged.id)}`,
          JSON.stringify({
            data: merged,
            timestamp: Date.now(),
          } satisfies CachedStatsEnvelope),
        );
      }
      return merged;
    });
    previousLevelRef.current = nextStats.level ?? previousLevelRef.current ?? 0;
    if (options?.levelUp) {
      setLevelUpState(options.levelUp);
    }
  }, []);

  const refreshStats = useCallback(async (options?: { silent?: boolean; trigger?: "init" | "event" | "manual" }) => {
    if (mode !== "authenticated") {
      setStats(null);
      previousLevelRef.current = null;
      return null;
    }

    const isManual = options?.trigger === "manual";
    const currentStats = statsRef.current;
    const hasFreshStats = currentStats && Date.now() - lastFetchedAtRef.current < USER_STATS_REFRESH_COOLDOWN_MS;
    if (!isManual && options?.trigger !== "event" && hasFreshStats) {
      return currentStats;
    }
    if (inFlightRefreshRef.current) {
      return inFlightRefreshRef.current;
    }

    if (!options?.silent) {
      setIsLoading(true);
    }

    const request = (async () => {
      try {
        const response = await apiClient.get<ApiUser>("/users/me/stats");
        const nextStats = response.data;
        const previousLevel = previousLevelRef.current;
        const nextLevel = nextStats.level ?? 0;

        applyStatsSnapshot(nextStats);
        lastFetchedAtRef.current = Date.now();

        if (options?.trigger === "event" && previousLevel !== null && nextLevel > previousLevel) {
          setLevelUpState({
            level: nextLevel,
            nextLevelXp: nextStats.nextLevelXp ?? 0,
            xp: nextStats.xp ?? 0,
          });
        }

        return nextStats;
      } catch {
        return null;
      } finally {
        inFlightRefreshRef.current = null;
        if (!options?.silent) {
          setIsLoading(false);
        }
      }
    })();

    inFlightRefreshRef.current = request;
    return request;
  }, [applyStatsSnapshot, mode]);

  useEffect(() => {
    if (mode !== "authenticated") {
      setStats(null);
      previousLevelRef.current = null;
      lastFetchedAtRef.current = 0;
      return;
    }
    const cached = readCachedStatsForKey(userStatsCacheKey);
    setStats(cached?.data ?? null);
    lastFetchedAtRef.current = cached?.timestamp ?? 0;
    void refreshStats({ silent: true, trigger: "init" });
  }, [mode, refreshStats, userStatsCacheKey]);

  useEffect(() => {
    statsRef.current = stats;
  }, [stats]);

  useEffect(() => {
    if (mode !== "authenticated") return undefined;

    const handleStatsUpdated = () => {
      void refreshStats({ trigger: "event" });
    };

    window.addEventListener(USER_STATS_UPDATED_EVENT, handleStatsUpdated);
    return () => window.removeEventListener(USER_STATS_UPDATED_EVENT, handleStatsUpdated);
  }, [mode, refreshStats]);

  const value = useMemo(
    () => ({
      applyStatsSnapshot,
      isLoading,
      refreshStats,
      stats,
    }),
    [applyStatsSnapshot, isLoading, refreshStats, stats],
  );

  return (
    <UserStatsContext.Provider value={value}>
      {children}
      <LevelUpModal onClose={() => setLevelUpState(null)} open={Boolean(levelUpState)} state={levelUpState} />
    </UserStatsContext.Provider>
  );
}

export function useUserStats() {
  const context = useContext(UserStatsContext);
  if (!context) {
    throw new Error("useUserStats must be used within UserStatsProvider");
  }
  return context;
}
