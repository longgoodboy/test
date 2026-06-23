import { AlertCircle, ClipboardList, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "../auth/AuthContext";
import { CompactSectionHeader } from "../components/CompactSectionHeader";
import { QuestCard } from "../components/QuestCard";
import { localizeMissionText } from "../i18n/contentLocalization";
import { claimMission, getCachedMissions, getMissions } from "../services/missionsApi";
import { emitUserStatsUpdated } from "../services/userStatsEvents";
import type { Mission } from "../services/types";

export function MissionsPage() {
  const { t, i18n } = useTranslation();
  const { mode } = useAuth();
  const [activeTab, setActiveTab] = useState("daily");
  const [missions, setMissions] = useState<Mission[]>(() => getCachedMissions("daily") ?? []);
  const [isLoading, setIsLoading] = useState(false);
  const [hasLoadError, setHasLoadError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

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
    setMissions((current) => current.map((mission) => (mission.id === missionId ? updated : mission)));
    emitUserStatsUpdated();
  }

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

  return (
    <div className="space-y-6">
      <CompactSectionHeader description={t("missions.description")} eyebrow={t("missions.title")} title={tabs.find((tab) => tab.id === activeTab)?.label ?? t("missions.title")} />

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
          <div className="space-y-3" key={quest.id}>
            <QuestCard
              {...quest}
              description={localizeMissionDescription(quest)}
              icon={ClipboardList}
              title={localizeMissionTitle(quest)}
            />
            {quest.completed && !quest.isClaimed ? (
              <button className="primary-button" onClick={() => void handleClaim(quest.id)} type="button">
                {t("missions.claimReward")}
              </button>
            ) : null}
          </div>
        ))}
      </section>
    </div>
  );
}
