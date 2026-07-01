import { motion } from "framer-motion";
import { ArrowRight, BookOpenCheck, Brain, CheckCircle2, ClipboardList, Sparkles, Target } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router-dom";
import { BuddyAvatar } from "../components/BuddyAvatar";
import { Card } from "../components/Card";
import { CompactSectionHeader } from "../components/CompactSectionHeader";
import { GuestAuthPromptModal } from "../components/GuestAuthPromptModal";
import { ProgressBar } from "../components/ProgressBar";
import { TextClamp } from "../components/TextClamp";
import { VirtualTutorWidget } from "../components/tutor/VirtualTutorWidget";
import { useAuth } from "../auth/AuthContext";
import { currentBuddy } from "../data/mockData";
import { useUserStats } from "../features/user-stats/UserStatsProvider";
import { localizeMissionText, localizeTopicLabel } from "../i18n/contentLocalization";
import { isCanceledRequestError } from "../services/apiClient";
import { getCachedDashboard, getDashboard } from "../services/dashboardApi";
import type { DashboardData, Mission } from "../services/types";

function localizeMissionParams(language: string, params?: Record<string, unknown> | null) {
  if (!params) return params;
  return {
    ...params,
    ...(typeof params.topic === "string" ? { topic: localizeTopicLabel(params.topic, language) } : {}),
  };
}

export function DashboardPage() {
  const { t, i18n } = useTranslation();
  const locale = i18n.language.startsWith("en") ? "en-US" : "vi-VN";
  const { mode } = useAuth();
  const { stats } = useUserStats();
  const navigate = useNavigate();
  const cachedDashboard = useMemo(() => (mode === "guest" ? null : getCachedDashboard()), [mode]);
  const [dashboard, setDashboard] = useState<DashboardData | null>(() => cachedDashboard);
  const [isLoading, setIsLoading] = useState(mode !== "guest" && !cachedDashboard);
  const [shouldRenderTutorWidget, setShouldRenderTutorWidget] = useState(false);
  const [showGuestBuddyPrompt, setShowGuestBuddyPrompt] = useState(false);

  useEffect(() => {
    if (mode === "guest") {
      setDashboard(null);
      setIsLoading(false);
      return;
    }

    const controller = new AbortController();
    let cancelled = false;
    setIsLoading(!cachedDashboard);

    getDashboard({ signal: controller.signal })
      .then((data) => {
        if (!cancelled) {
          setDashboard(data);
        }
      })
      .catch((error) => {
        if (cancelled || isCanceledRequestError(error)) {
          return;
        }
        if (import.meta.env.DEV) {
          console.error("Failed to load dashboard:", error);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [cachedDashboard, mode]);

  useEffect(() => {
    if (mode === "guest") {
      setShouldRenderTutorWidget(false);
      return;
    }

    let timeoutId = 0;
    let idleId = 0;
    const scheduleMount = () => {
      timeoutId = window.setTimeout(() => {
        setShouldRenderTutorWidget(true);
      }, 450);
    };

    if ("requestIdleCallback" in window) {
      idleId = window.requestIdleCallback(() => {
        setShouldRenderTutorWidget(true);
      }, { timeout: 900 });
    } else {
      scheduleMount();
    }

    return () => {
      if (idleId && "cancelIdleCallback" in window) {
        window.cancelIdleCallback(idleId);
      }
      if (timeoutId) {
        window.clearTimeout(timeoutId);
      }
    };
  }, [mode]);

  const dashboardUser = {
    level: stats?.level ?? dashboard?.user?.level ?? 1,
    xp: stats?.xp ?? dashboard?.user?.xp ?? 0,
    nextLevelXp: stats?.nextLevelXp ?? dashboard?.user?.nextLevelXp ?? 1000,
    totalXp: stats?.totalXp ?? dashboard?.user?.totalXp ?? stats?.xp ?? 0,
  };
  const dailyQuests: Mission[] = dashboard?.dailyQuests ?? [];
  const displayedBuddy = dashboard?.currentBuddy ?? currentBuddy;

  function localizeMissionTitle(mission: Mission) {
    if (mission.titleKey) {
      return t(mission.titleKey, { ...localizeMissionParams(i18n.language, mission.titleParams), defaultValue: localizeMissionText(mission.title, i18n.language) });
    }
    return localizeMissionText(mission.title, i18n.language);
  }

  const primaryGoal = dailyQuests[0];
  const primaryGoalTitle = primaryGoal ? localizeMissionTitle(primaryGoal) : t("dashboard.todayGoalTask");
  const primaryGoalProgress = primaryGoal ? `${Math.min(primaryGoal.progress, primaryGoal.target)}/${primaryGoal.target}` : "1/1";
  const primaryGoalReward = primaryGoal?.rewardXp ?? 10;
  const journeyCards = [
    {
      accent: "from-violet-50 via-fuchsia-50 to-white",
      cta: t("dashboard.ctaStart"),
      description: t("dashboard.dailyQuizAvailable"),
      icon: ClipboardList,
      title: t("dashboard.dailyQuiz"),
      to: "/quiz",
    },
    {
      accent: "from-sky-50 via-blue-50 to-white",
      cta: t("dashboard.ctaView"),
      description: t("dashboard.doubleQuizAvailable"),
      icon: BookOpenCheck,
      title: t("dashboard.doubleQuizDay"),
      to: "/missions",
    },
  ];

  if (isLoading) {
    return <Card className="p-6 text-center font-black text-foreground">{t("dashboard.loading")}</Card>;
  }

  return (
    <>
      {showGuestBuddyPrompt ? <GuestAuthPromptModal description={t("dashboard.guestPrompt")} onClose={() => setShowGuestBuddyPrompt(false)} /> : null}
      {shouldRenderTutorWidget ? <VirtualTutorWidget initialMessage={t("dashboard.tutorMessage")} mode="onboarding" /> : null}

      <main className="grid min-w-0 gap-6 overflow-x-hidden 2xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-6">
        <motion.section
          animate={{ opacity: 1, y: 0 }}
          className="hero-surface relative overflow-hidden rounded-[2rem] p-6 sm:p-7 xl:p-8"
          initial={{ opacity: 0, y: 16 }}
          transition={{ duration: 0.45, ease: "easeOut" }}
        >
          <div className="absolute bottom-0 right-16 hidden h-64 w-64 rounded-full bg-brand-200/40 blur-3xl dark:bg-violet-500/18 lg:block" />
          <div className="absolute right-12 top-10 hidden text-amber-400/90 dark:text-amber-300/70 lg:block">
            <Sparkles size={28} />
          </div>
          <div className="relative grid min-w-0 gap-8 xl:grid-cols-[minmax(0,1fr)_320px] xl:items-center 2xl:grid-cols-[minmax(0,1fr)_360px]">
            <div className="min-w-0">
              <span className="soft-chip dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-100">
                <Brain size={16} />
                {t("dashboard.heroChip")}
              </span>
              <h1 className="mt-5 max-w-4xl text-[2.6rem] font-black leading-[0.98] tracking-tight text-foreground dark:text-slate-50 sm:text-[3.5rem] xl:text-[4.5rem]">
                {t("dashboard.heroTitlePrefix")} <span className="text-brand-700 dark:text-violet-400">{t("dashboard.heroTitleAccent")}</span>
              </h1>
              <TextClamp className="mt-5 max-w-xl text-base leading-8 text-slate-500 dark:text-slate-300 sm:text-[1.05rem]" lines={2} title={t("dashboard.heroDescription")}>
                {t("dashboard.heroDescription")}
              </TextClamp>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                <Link className="primary-button justify-center" data-onboarding="home-start-quiz" to="/quiz">
                  {t("dashboard.startQuiz")}
                  <ArrowRight size={18} />
                </Link>
                <button
                  className="secondary-button justify-center"
                  data-onboarding="buddy-room-entry"
                  onClick={() => navigate("/buddy-room")}
                  type="button"
                >
                  {t("dashboard.enterBuddyRoom")}
                </button>
              </div>
            </div>

            <div className="relative mx-auto flex w-full justify-center">
              <div className="absolute inset-x-8 bottom-3 h-16 rounded-full bg-brand-300/25 blur-2xl" />
              <BuddyAvatar
                emoji={displayedBuddy.emoji}
                fallbackImage={displayedBuddy.fallbackImage}
                gradient={displayedBuddy.gradient}
                size="xl"
                variant={displayedBuddy.id as any}
              />
            </div>
          </div>
        </motion.section>

        <section className="space-y-5">
          <CompactSectionHeader description={t("dashboard.loopTitle")} title={t("dashboard.continueJourney")} />
          <div className="grid gap-4 xl:grid-cols-2">
            {journeyCards.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  className={`rounded-[1.7rem] border border-white/70 bg-gradient-to-br ${item.accent} p-4 shadow-[0_18px_50px_rgba(148,163,184,0.10)] dark:border-white/10 dark:from-slate-900 dark:via-slate-900 dark:to-slate-950 dark:shadow-[0_22px_48px_rgba(2,6,23,0.28)]`}
                  key={item.title}
                >
                  <div className="flex h-full flex-col">
                    <div className="grid h-12 w-12 place-items-center rounded-2xl bg-white/80 text-brand-700 shadow-[0_12px_25px_rgba(167,139,250,0.16)] dark:bg-violet-500/10 dark:text-violet-300 dark:shadow-none">
                      <Icon size={22} />
                    </div>
                    <h3 className="mt-4 text-xl font-black text-foreground dark:text-slate-50">{item.title}</h3>
                    <p className="mt-1 text-sm font-semibold text-slate-500 dark:text-slate-300">{item.description}</p>
                    <Link className="secondary-button mt-6 justify-center bg-white/90 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-100 dark:hover:bg-white/[0.06]" to={item.to}>
                      {item.cta}
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
        </div>

        <aside className="min-w-0 space-y-6 2xl:w-[340px]">
          <Card className="rounded-[1.8rem] p-6">
            <CompactSectionHeader
              action={<CheckCircle2 className="text-emerald-500" size={24} />}
              description={t("dashboard.refreshAfter", { time: "10:15:30" })}
              title={t("dashboard.yourProgress")}
            />
            <div className="mt-5 grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-3">
              <div className="min-w-0 rounded-2xl bg-muted p-3 dark:border dark:border-white/8 dark:bg-white/[0.035]">
                <p className="text-sm font-bold text-muted-foreground">{t("common.totalXp")}</p>
                <p className="mt-1 min-w-0 whitespace-nowrap text-[22px] font-black tabular-nums leading-none tracking-[-0.04em] text-foreground sm:text-[24px]">
                  {(dashboardUser.totalXp ?? dashboardUser.xp ?? 0).toLocaleString(locale)}
                </p>
              </div>
              <div className="min-w-0 rounded-2xl bg-muted p-3 dark:border dark:border-white/8 dark:bg-white/[0.035]">
                <p className="text-sm font-bold text-muted-foreground">{t("common.currentLevel")}</p>
                <p className="mt-1 min-w-0 whitespace-nowrap text-[24px] font-black tabular-nums leading-none tracking-[-0.04em] text-foreground sm:text-[26px]">
                  Lv. {dashboardUser.level}
                </p>
              </div>
            </div>
            <div className="mt-5">
              <div className="flex justify-between gap-3 text-sm font-bold text-muted-foreground">
                <span className="whitespace-nowrap tabular-nums">{dashboardUser.xp} XP</span>
                <span className="whitespace-nowrap tabular-nums">{dashboardUser.nextLevelXp} XP</span>
              </div>
              <ProgressBar className="mt-2" max={dashboardUser.nextLevelXp ?? 1000} value={dashboardUser.xp ?? 0} />
            </div>
            <div className="mt-6 rounded-[1.55rem] border border-brand-100/70 bg-gradient-to-br from-white via-white to-brand-50/60 p-4 dark:border-white/10 dark:bg-[linear-gradient(180deg,rgba(20,28,45,0.98),rgba(15,23,42,0.98))]">
              <div className="flex items-center gap-3">
                <div className="grid h-11 w-11 place-items-center rounded-2xl bg-brand-100 text-brand-700 dark:bg-violet-500/12 dark:text-violet-300">
                  <Target size={22} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[1.05rem] font-black text-foreground dark:text-slate-50">{t("dashboard.todaysGoal")}</p>
                  <TextClamp className="mt-1 text-sm font-semibold leading-6 text-slate-500 dark:text-slate-300" lines={2} title={primaryGoalTitle}>
                    {primaryGoalTitle}
                  </TextClamp>
                  <p className="mt-1 text-sm font-black text-brand-700 dark:text-violet-300">+{primaryGoalReward} XP</p>
                </div>
                <div className="grid h-14 w-14 shrink-0 place-items-center rounded-full border-[3px] border-brand-400/30 text-sm font-black text-brand-700 shadow-[inset_0_0_0_6px_rgba(255,255,255,0.95)] dark:border-violet-300/22 dark:text-violet-300 dark:shadow-[inset_0_0_0_6px_rgba(15,23,42,0.92)]">
                  {primaryGoalProgress}
                </div>
              </div>
            </div>
          </Card>
        </aside>
      </main>
    </>
  );
}
