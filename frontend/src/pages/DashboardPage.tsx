import { motion } from "framer-motion";
import { ArrowRight, Brain, CheckCircle2, ClipboardList, Sparkles } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router-dom";
import { AiSuggestionCard } from "../components/AiSuggestionCard";
import { BuddyAvatar } from "../components/BuddyAvatar";
import { Card } from "../components/Card";
import { CompactSectionHeader } from "../components/CompactSectionHeader";
import { GuestAuthPromptModal } from "../components/GuestAuthPromptModal";
import { ProgressBar } from "../components/ProgressBar";
import { QuestCard } from "../components/QuestCard";
import { TextClamp } from "../components/TextClamp";
import { useActiveBuddy } from "../components/buddy/useActiveBuddy";
import { useAuth } from "../auth/AuthContext";
import { useUserStats } from "../features/user-stats/UserStatsProvider";
import { localizeMissionText } from "../i18n/contentLocalization";
import { getCachedDashboard, getDashboard } from "../services/dashboardApi";
import type { DashboardData, Mission } from "../services/types";
import { repairMojibake } from "../utils/repairMojibake";

export function DashboardPage() {
  const { t, i18n } = useTranslation();
  const locale = i18n.language.startsWith("en") ? "en-US" : "vi-VN";
  const { mode } = useAuth();
  const { stats } = useUserStats();
  const navigate = useNavigate();
  const { activeBuddy } = useActiveBuddy();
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
  const displayedBuddy = dashboard?.currentBuddy ?? activeBuddy;

  function localizeMissionTitle(mission: Mission) {
    if (mission.titleKey) {
      return t(mission.titleKey, { ...(mission.titleParams ?? {}), defaultValue: localizeMissionText(mission.title, i18n.language) });
    }
    return localizeMissionText(mission.title, i18n.language);
  }

  function localizeMissionDescription(mission: Mission) {
    if (mission.descriptionKey) {
      return t(mission.descriptionKey, { ...(mission.descriptionParams ?? {}), defaultValue: localizeMissionText(mission.description, i18n.language) });
    }
    return localizeMissionText(mission.description, i18n.language);
  }

  const compactSuggestions = useMemo(() => {
    const firstQuest = dailyQuests[0];
    return [
      firstQuest ? localizeMissionTitle(firstQuest) : t("dashboard.startQuiz"),
      t("dashboard.enterBuddyRoom"),
      t("dashboard.viewAllMissions"),
    ].slice(0, 3);
  }, [dailyQuests, i18n.language, t]);

  const aiSummary = (repairMojibake(dashboard?.aiSuggestion?.text) ?? t("dashboard.encouragementText")).trim().slice(0, 120);

  if (isLoading) {
    return <Card className="p-6 text-center font-black text-foreground">{t("dashboard.loading")}</Card>;
  }

  return (
    <div className="grid min-w-0 gap-6 2xl:grid-cols-[minmax(0,1fr)_340px]">
      {showGuestBuddyPrompt ? <GuestAuthPromptModal description={t("dashboard.guestPrompt")} onClose={() => setShowGuestBuddyPrompt(false)} /> : null}

      <div className="min-w-0 space-y-6">
        <motion.section
          animate={{ opacity: 1, y: 0 }}
          className="hero-surface relative overflow-hidden rounded-[2rem] p-5 sm:p-7"
          initial={{ opacity: 0, y: 16 }}
          transition={{ duration: 0.45, ease: "easeOut" }}
        >
          <div className="absolute bottom-0 right-12 hidden h-56 w-56 rounded-full bg-brand-200/40 blur-3xl lg:block" />
          <div className="absolute right-12 top-8 hidden text-amber-400 lg:block">
            <Sparkles size={28} />
          </div>
          <div className="relative grid min-w-0 gap-8 xl:grid-cols-[minmax(0,1fr)_280px] xl:items-center 2xl:grid-cols-[minmax(0,1fr)_330px]">
            <div className="min-w-0">
              <span className="soft-chip">
                <Brain size={16} />
                {t("dashboard.heroChip")}
              </span>
              <h1 className="mt-4 max-w-3xl text-2xl font-black leading-[1.08] tracking-tight text-foreground sm:text-4xl md:text-5xl xl:text-6xl">
                {t("dashboard.heroTitlePrefix")} <span className="text-brand-700">{t("dashboard.heroTitleAccent")}</span>
              </h1>
              <TextClamp className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base" lines={2} title={t("dashboard.heroDescription")}>
                {t("dashboard.heroDescription")}
              </TextClamp>
              <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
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

            <div className="relative mx-auto">
              <div className="absolute inset-x-5 bottom-0 h-14 rounded-full bg-brand-300/25 blur-2xl" />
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

        <Card className="p-6">
          <CompactSectionHeader description={t("dashboard.loopTitle")} title={t("dashboard.dailyMissions")} />
          <div className="mt-5 grid gap-4 lg:grid-cols-2">
            {dailyQuests.slice(0, 2).map((quest) => (
              <QuestCard
                {...quest}
                description={localizeMissionDescription(quest)}
                icon={ClipboardList}
                key={quest.id}
                title={localizeMissionTitle(quest)}
              />
            ))}
          </div>
          <Link className="secondary-button mt-5 w-full justify-center sm:w-auto" to="/missions">
            {t("dashboard.viewAllMissions")}
          </Link>
        </Card>
      </div>

      <aside className="min-w-0 space-y-6 2xl:w-[340px]">
        <Card className="p-6">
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
        </Card>

        <AiSuggestionCard suggestions={compactSuggestions} summary={aiSummary} title={t("dashboard.encouragementTitle")} />

        <Card className="p-5" data-onboarding="dashboard-progress">
          <div className="flex items-center gap-3">
            <BuddyAvatar
              emoji={displayedBuddy.emoji}
              fallbackImage={displayedBuddy.fallbackImage}
              gradient={displayedBuddy.gradient}
              size="sm"
              variant={displayedBuddy.id as any}
            />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-black text-foreground">{displayedBuddy.name}</p>
              <TextClamp className="mt-1 text-sm font-semibold text-muted-foreground" lines={1} title={t("dashboard.viewDetails")}>
                {t("dashboard.viewDetails")}
              </TextClamp>
            </div>
            <Link className="secondary-button justify-center px-4 py-2 text-sm" to="/progress">
              {t("dashboard.viewDetails")}
            </Link>
          </div>
        </Card>
      </aside>
    </div>
  );
}
