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
  const [dashboard, setDashboard] = useState<DashboardData | null>(() => (mode === "guest" ? null : getCachedDashboard()));
  const [isLoading, setIsLoading] = useState(mode !== "guest" && !getCachedDashboard());
  const [showGuestBuddyPrompt, setShowGuestBuddyPrompt] = useState(false);

  useEffect(() => {
    if (mode === "guest") {
      setDashboard(null);
      setIsLoading(false);
      return;
    }

    const controller = new AbortController();
    let cancelled = false;
    setIsLoading(!getCachedDashboard());

    getDashboard({ signal: controller.signal })
      .then((data) => {
        if (!cancelled) {
          setDashboard(data);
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
      cta: t("dashboard.ctaStart"),
      description: t("dashboard.dailyQuizAvailable"),
      icon: ClipboardList,
      title: t("dashboard.dailyQuiz"),
      to: "/quiz",
    },
    {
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
    <main className="grid min-w-0 gap-6 overflow-x-hidden 2xl:grid-cols-[minmax(0,1fr)_340px]">
      {showGuestBuddyPrompt ? <GuestAuthPromptModal description={t("dashboard.guestPrompt")} onClose={() => setShowGuestBuddyPrompt(false)} /> : null}
      <VirtualTutorWidget initialMessage={t("dashboard.tutorMessage")} mode="onboarding" />

      <div className="min-w-0 space-y-6">
        <motion.section
          animate={{ opacity: 1, y: 0 }}
          className="hero-surface relative overflow-hidden rounded-[2rem] p-6 sm:p-7 xl:p-8"
          initial={{ opacity: 0, y: 16 }}
          transition={{ duration: 0.45, ease: "easeOut" }}
        >
          <div className="absolute bottom-0 right-16 hidden h-64 w-64 rounded-full bg-brand-200/40 blur-3xl lg:block" />
          <div className="absolute right-12 top-10 hidden text-amber-400 lg:block">
            <Sparkles size={28} />
          </div>
          <div className="relative grid min-w-0 gap-8 xl:grid-cols-[minmax(0,1fr)_320px] xl:items-center 2xl:grid-cols-[minmax(0,1fr)_360px]">
            <div className="min-w-0">
              <span className="soft-chip">
                <Brain size={16} />
                {t("dashboard.heroChip")}
              </span>
              <h1 className="mt-5 max-w-4xl text-[2.6rem] font-black leading-[0.98] tracking-tight text-foreground sm:text-[3.5rem] xl:text-[4.5rem]">
                {t("dashboard.heroTitlePrefix")} <span className="text-brand-700">{t("dashboard.heroTitleAccent")}</span>
              </h1>
              <TextClamp className="mt-5 max-w-xl text-base leading-8 text-slate-500 sm:text-[1.05rem]" lines={2} title={t("dashboard.heroDescription")}>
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
                <div className="dashboard-journey-card rounded-[1.7rem] p-4" key={item.title}>
                  <div className="flex h-full flex-col">
                    <div className="dashboard-journey-icon grid h-12 w-12 place-items-center rounded-2xl text-brand-700">
                      <Icon size={22} />
                    </div>
                    <h3 className="mt-4 text-xl font-black text-foreground">{item.title}</h3>
                    <p className="mt-1 text-sm font-semibold text-muted-foreground">{item.description}</p>
                    <Link className="dashboard-journey-button secondary-button mt-6 justify-center" to={item.to}>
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
          <div className="mt-5 grid gap-3 min-[360px]:grid-cols-2">
            <div className="rounded-2xl bg-muted p-4">
              <p className="text-sm font-bold text-muted-foreground">{t("common.totalXp")}</p>
              <p className="mt-1 whitespace-nowrap text-3xl font-black tabular-nums text-foreground">{(dashboardUser.totalXp ?? dashboardUser.xp ?? 0).toLocaleString(locale)}</p>
            </div>
            <div className="rounded-2xl bg-muted p-4">
              <p className="text-sm font-bold text-muted-foreground">{t("common.currentLevel")}</p>
              <p className="mt-1 whitespace-nowrap text-3xl font-black tabular-nums text-foreground">Lv. {dashboardUser.level}</p>
            </div>
          </div>
          <div className="mt-5">
            <div className="flex justify-between gap-3 text-sm font-bold text-muted-foreground">
              <span className="whitespace-nowrap tabular-nums">{dashboardUser.xp} XP</span>
              <span className="whitespace-nowrap tabular-nums">{dashboardUser.nextLevelXp} XP</span>
            </div>
            <ProgressBar className="mt-2" max={dashboardUser.nextLevelXp ?? 1000} value={dashboardUser.xp ?? 0} />
          </div>
          <div className="dashboard-goal-card mt-6 rounded-[1.55rem] p-4">
            <div className="flex items-center gap-3">
              <div className="dashboard-goal-icon grid h-11 w-11 place-items-center rounded-2xl text-brand-700">
                <Target size={22} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[1.05rem] font-black text-foreground">{t("dashboard.todaysGoal")}</p>
                <TextClamp className="mt-1 text-sm font-semibold leading-6 text-muted-foreground" lines={2} title={primaryGoalTitle}>
                  {primaryGoalTitle}
                </TextClamp>
                <p className="mt-1 text-sm font-black text-brand-700">+{primaryGoalReward} XP</p>
              </div>
              <div className="dashboard-goal-progress grid h-14 w-14 place-items-center rounded-full text-sm font-black text-brand-700">
                {primaryGoalProgress}
              </div>
            </div>
          </div>
        </Card>
      </aside>
    </main>
  );
}
