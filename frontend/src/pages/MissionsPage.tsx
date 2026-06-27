import { AlertCircle, CheckCircle2, ClipboardList, RefreshCw, RotateCw } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "../auth/AuthContext";
import { CompactSectionHeader } from "../components/CompactSectionHeader";
import { QuestCard } from "../components/QuestCard";
import { localizeMissionText, localizeTopicLabel } from "../i18n/contentLocalization";
import { useUserStats } from "../features/user-stats/UserStatsProvider";
import { claimMission, getCachedMissions, getMissions, getQuestRefreshStatus, refreshAiQuests, setCachedMissions } from "../services/missionsApi";
import { emitUserStatsUpdated } from "../services/userStatsEvents";
import type { Mission, QuestRefreshStatus } from "../services/types";

function getErrorMessage(error: unknown, fallback: string) {
  if (typeof error === "object" && error && "response" in error) {
    const response = (error as { response?: { data?: { message?: string } } }).response;
    if (response?.data?.message) return response.data.message;
  }
  return fallback;
}

function localizeMissionParams(language: string, params?: Record<string, unknown> | null) {
  if (!params) return params;
  return {
    ...params,
    ...(typeof params.topic === "string" ? { topic: localizeTopicLabel(params.topic, language) } : {}),
  };
}

export function MissionsPage() {
  const { t, i18n } = useTranslation();
  const { mode } = useAuth();
  const { refreshStats } = useUserStats();
  const [activeTab, setActiveTab] = useState("daily");
  const [missions, setMissions] = useState<Mission[]>(() => getCachedMissions("daily") ?? []);
  const [isLoading, setIsLoading] = useState(false);
  const [hasLoadError, setHasLoadError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [refreshStatus, setRefreshStatus] = useState<QuestRefreshStatus | null>(null);
  const [isRefreshStatusLoading, setIsRefreshStatusLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [confirmScope, setConfirmScope] = useState<"daily" | "weekly" | null>(null);

  const tabs = [
    { id: "daily", label: t("missions.tabs.daily") },
    { id: "weekly", label: t("missions.tabs.weekly") },
    { id: "achievement", label: t("missions.tabs.achievement") },
  ];

  useEffect(() => {
    if (mode === "guest") {
      setMissions([]);
      setIsLoading(false);
      setHasLoadError(false);
      return;
    }

    let cancelled = false;
    const controller = new AbortController();
    const cachedMissions = getCachedMissions(activeTab);
    if (cachedMissions?.length) {
      setMissions(cachedMissions);
      setIsLoading(false);
    } else {
      setIsLoading(true);
      setMissions([]);
    }
    setHasLoadError(false);

    getMissions(activeTab, controller.signal)
      .then((data) => {
        if (!cancelled) setMissions(data);
      })
      .catch(() => {
        if (!cancelled) {
          setMissions([]);
          setHasLoadError(true);
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [activeTab, mode, reloadKey]);

  async function handleClaim(missionId: string) {
    const updated = await claimMission(missionId);
    setMissions((current) => {
      const nextMissions = current.map((mission) => (mission.id === missionId ? updated : mission));
      setCachedMissions(activeTab, nextMissions);
      return nextMissions;
    });
    await refreshStats({ silent: true, trigger: "manual" });
    emitUserStatsUpdated();
  }

  async function loadRefreshStatus(scope: "daily" | "weekly") {
    setIsRefreshStatusLoading(true);
    try {
      setRefreshStatus(await getQuestRefreshStatus(scope));
    } catch {
      setRefreshStatus(null);
    } finally {
      setIsRefreshStatusLoading(false);
    }
  }

  async function handleConfirmRefresh() {
    if (!confirmScope || isRefreshing) return;
    setIsRefreshing(true);
    setStatusMessage(t("missions.refreshLoading"));
    try {
      const refreshed = await refreshAiQuests(confirmScope);
      setMissions(refreshed.missions);
      setCachedMissions(confirmScope, refreshed.missions);
      setRefreshStatus(refreshed.status);
      await refreshStats({ silent: true, trigger: "manual" });
      emitUserStatsUpdated();
      setStatusMessage(t("missions.refreshSuccess"));
      setConfirmScope(null);
    } catch (error) {
      setStatusMessage(getErrorMessage(error, t("missions.loadErrorDescription")));
    } finally {
      setIsRefreshing(false);
    }
  }

  function localizeMissionTitle(mission: Mission) {
    if (mission.titleKey) {
      return t(mission.titleKey, { ...localizeMissionParams(i18n.language, mission.titleParams), defaultValue: localizeMissionText(mission.title, i18n.language) });
    }
    return localizeMissionText(mission.title, i18n.language);
  }

  function localizeMissionDescription(mission: Mission) {
    if (mission.descriptionKey) {
      return t(mission.descriptionKey, { ...localizeMissionParams(i18n.language, mission.descriptionParams), defaultValue: localizeMissionText(mission.description, i18n.language) });
    }
    return localizeMissionText(mission.description, i18n.language);
  }

  useEffect(() => {
    if (!statusMessage) return undefined;
    const timeoutId = window.setTimeout(() => setStatusMessage(null), 3200);
    return () => window.clearTimeout(timeoutId);
  }, [statusMessage]);

  useEffect(() => {
    if (activeTab === "daily" || activeTab === "weekly") {
      void loadRefreshStatus(activeTab);
      return;
    }
    setRefreshStatus(null);
  }, [activeTab, reloadKey]);

  const activeRefreshScope = activeTab === "daily" || activeTab === "weekly" ? activeTab : null;
  const refreshAction = activeRefreshScope ? (
    <button
      className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-card text-muted-foreground shadow-sm transition hover:text-foreground disabled:cursor-not-allowed disabled:opacity-60"
      disabled={isRefreshing || isRefreshStatusLoading}
      onClick={() => {
        if (refreshStatus && !refreshStatus.canRefresh) {
          setStatusMessage(t("missions.refreshExhausted"));
          return;
        }
        setConfirmScope(activeRefreshScope);
      }}
      title={t("missions.refreshTooltip")}
      type="button"
    >
      <RotateCw className={isRefreshing ? "animate-spin" : ""} size={18} />
    </button>
  ) : null;

  return (
    <div className="space-y-6">
      {statusMessage ? (
        <div className="rounded-2xl border border-violet-300/40 bg-violet-500/10 px-4 py-3 text-sm font-bold text-violet-800 dark:border-violet-300/20 dark:text-violet-200">
          {statusMessage}
        </div>
      ) : null}

      <CompactSectionHeader
        action={refreshAction}
        description={isRefreshing ? t("missions.refreshLoading") : t("missions.description")}
        eyebrow={t("missions.title")}
        title={tabs.find((tab) => tab.id === activeTab)?.label ?? t("missions.title")}
      />

      <div className="grid w-full grid-cols-1 rounded-2xl border border-border bg-card p-1 shadow-sm min-[360px]:inline-flex min-[360px]:w-auto min-[360px]:grid-cols-none">
        {tabs.map((tab) => (
          <button
            className={`rounded-xl px-4 py-2.5 text-sm font-bold transition min-[360px]:px-5 ${
              activeTab === tab.id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
            }`}
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            type="button"
          >
            {tab.label}
          </button>
        ))}
      </div>

      <section className="grid gap-4 xl:grid-cols-2">
        {isLoading ? (
          <div className="flex items-center gap-3 rounded-2xl border border-border bg-card p-5 font-bold text-muted-foreground" role="status">
            <RefreshCw className="animate-spin text-primary" size={20} />
            {t("missions.loading")}
          </div>
        ) : null}

        {!isLoading && hasLoadError ? (
          <div className="rounded-2xl border border-rose-400/30 bg-rose-500/8 p-5 text-foreground" role="alert">
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 shrink-0 text-rose-500" size={20} />
              <div>
                <p className="font-black">{t("missions.loadErrorTitle")}</p>
                <p className="mt-1 text-sm font-semibold leading-6 text-muted-foreground">{t("missions.loadErrorDescription")}</p>
              </div>
            </div>
            <button className="secondary-button mt-4" onClick={() => setReloadKey((current) => current + 1)} type="button">
              <RefreshCw size={17} />
              {t("common.retry")}
            </button>
          </div>
        ) : null}

        {!isLoading && !hasLoadError && missions.length === 0 ? (
          <p className="font-bold text-muted-foreground">{t("missions.empty")}</p>
        ) : null}

        {missions.map((quest) => (
          <QuestCard
            {...quest}
            aiGenerated={quest.aiGenerated}
            description={localizeMissionDescription(quest)}
            generatedReason={quest.generatedReason}
            rewardCoins={quest.rewardCoins}
            rewardXp={quest.rewardXp}
            footer={
              quest.completed ? (
                quest.isClaimed ? (
                  <div className="inline-flex h-9 w-auto max-w-full items-center justify-center gap-2 rounded-xl border border-emerald-300/40 bg-emerald-500/10 px-4 text-sm font-black text-emerald-700 dark:border-emerald-300/20 dark:text-emerald-300">
                    <CheckCircle2 size={18} />
                    {t("rewards.claimed")}
                  </div>
                ) : (
                  <button className="primary-button h-9 w-auto justify-center rounded-xl px-4 text-sm" onClick={() => void handleClaim(quest.id)} type="button">
                    {t("missions.claimReward")}
                  </button>
                )
              ) : null
            }
            icon={ClipboardList}
            key={quest.id}
            title={localizeMissionTitle(quest)}
          />
        ))}
      </section>

      {confirmScope ? (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/50 px-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-[1.75rem] border border-border/80 bg-card p-6 text-card-foreground shadow-[0_28px_80px_rgba(15,23,42,0.25)]">
            <p className="text-xs font-black uppercase tracking-[0.14em] text-violet-600 dark:text-violet-300">{t("missions.refreshConfirmTitle")}</p>
            <p className="mt-3 text-sm font-semibold leading-6 text-foreground">
              {refreshStatus?.hasIncomplete ? t("missions.refreshConfirmIncomplete") : t("missions.refreshConfirmComplete")}
            </p>
            <div className="mt-4 rounded-2xl border border-border/70 bg-muted/40 px-4 py-3">
              <p className="text-[11px] font-black uppercase tracking-[0.14em] text-muted-foreground">{t("missions.refreshCost")}</p>
              <p className="mt-2 text-lg font-black text-foreground">
                {refreshStatus?.nextCost && refreshStatus.nextCost > 0 ? `${refreshStatus.nextCost} xu` : t("missions.refreshFree")}
              </p>
            </div>
            <div className="mt-5 flex flex-wrap justify-end gap-3">
              <button className="secondary-button h-10 px-4 text-sm" onClick={() => setConfirmScope(null)} type="button">
                {t("missions.refreshCancel")}
              </button>
              <button className="primary-button h-10 px-5 text-sm" disabled={isRefreshing} onClick={() => void handleConfirmRefresh()} type="button">
                {isRefreshing ? t("missions.refreshing") : t("missions.refreshConfirm")}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
