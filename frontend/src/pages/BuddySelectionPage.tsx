import { BadgeCheck, Bot, Image as ImageIcon, Lock, Sparkles } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { GuestAuthPromptModal } from "../components/GuestAuthPromptModal";
import { Card } from "../components/Card";
import { CompactSectionHeader } from "../components/CompactSectionHeader";
import { TextClamp } from "../components/TextClamp";
import { Buddy3DStage } from "../components/buddy/Buddy3DStage";
import { BuddySelectionGrid } from "../components/buddy/BuddySelectionGrid";
import { useActiveBuddy } from "../components/buddy/useActiveBuddy";
import { useCompanionModelStore } from "../components/buddy/useCompanionModelStore";
import { useUserStats } from "../features/user-stats/UserStatsProvider";
import { getLocalizedBackgroundContent, getLocalizedBuddyContent } from "../i18n/contentLocalization";

type CollectionFilter = "all" | "locked" | "unlocked";
type ModelUiRarity = "common" | "rare" | "epic" | "legendary";

const MODEL_RARITY_OVERRIDES: Record<string, ModelUiRarity> = {
  "buddy-1-vrm": "legendary",
  "naruto-vrm": "legendary",
  "vrm-8329890252317737768": "epic",
  "vrm-8590256991748008892": "epic",
  "changli-vrm": "rare",
  "carlotta-vrm": "rare",
  "yinlin-vrm": "rare",
};

const MODEL_NEW_IDS = new Set(["vrm-8329890252317737768", "vrm-8590256991748008892", "vivi-vrm"]);

function resolveModelUiRarity(value?: string, modelId?: string): ModelUiRarity {
  if (modelId && MODEL_RARITY_OVERRIDES[modelId]) {
    return MODEL_RARITY_OVERRIDES[modelId];
  }
  if (value === "legendary" || value === "achievement") return "legendary";
  if (value === "epic") return "epic";
  if (value === "rare") return "rare";
  return "common";
}

export function BuddySelectionPage() {
  const { t, i18n } = useTranslation();
  const locale = i18n.language.startsWith("en") ? "en-US" : "vi-VN";
  const { mode } = useAuth();
  const { stats: userStats } = useUserStats();
  const { activeBuddy, activeBuddyId, allBuddies, selectBuddy } = useActiveBuddy();
  const { clearEquippedModel, equipModel, equippedModelId, isBuddy3DEnabled, roomBackgrounds, selectBackground, selectedBackgroundId, storeCompanionModels } =
    useCompanionModelStore();
  const navigate = useNavigate();
  const [guestPrompt, setGuestPrompt] = useState("");
  const [collectionFilter, setCollectionFilter] = useState<CollectionFilter>("all");
  const isGuest = mode === "guest";
  const localizedModels = storeCompanionModels.map((model) => getLocalizedBuddyContent(model, i18n.language));
  const localizedBackgrounds = roomBackgrounds.map((background) => getLocalizedBackgroundContent(background, i18n.language));
  const [selectedCollectionModelId, setSelectedCollectionModelId] = useState<string>(() => equippedModelId ?? localizedModels[0]?.id ?? "");
  const allCollectionModels = useMemo(
    () =>
      localizedModels.map((model) => {
        const isActive = isBuddy3DEnabled && equippedModelId === model.id;
        const isUnlocked = Boolean(model.unlocked);
        const rarity = resolveModelUiRarity(model.rarity, model.id);
        const isNew = isUnlocked && MODEL_NEW_IDS.has(model.id);
        const isSelected = selectedCollectionModelId === model.id;
        const status = isActive ? "using" : isSelected ? "selected" : !isUnlocked ? "locked" : isNew ? "new" : "unlocked";

        return {
          ...model,
          isActive,
          isSelected,
          isNew,
          isUnlocked,
          rarity,
          status,
        };
      }),
    [equippedModelId, i18n.language, isBuddy3DEnabled, localizedModels, selectedCollectionModelId],
  );
  const ownedBackgrounds = localizedBackgrounds.filter((background) => background.unlocked);
  const selected2DBuddyId = isBuddy3DEnabled ? null : activeBuddyId;

  useEffect(() => {
    if (equippedModelId) {
      setSelectedCollectionModelId(equippedModelId);
      return;
    }
    if (!selectedCollectionModelId && allCollectionModels[0]?.id) {
      setSelectedCollectionModelId(allCollectionModels[0].id);
    }
  }, [allCollectionModels, equippedModelId, selectedCollectionModelId]);

  const filteredCollectionModels = useMemo(() => {
    if (collectionFilter === "unlocked") {
      return allCollectionModels.filter((model) => model.isUnlocked);
    }
    if (collectionFilter === "locked") {
      return allCollectionModels.filter((model) => !model.isUnlocked);
    }
    return allCollectionModels;
  }, [allCollectionModels, collectionFilter]);

  const heroShellClassName = `bg-gradient-to-br ${activeBuddy.gradient} shadow-[0_26px_80px_rgba(15,23,42,0.10)] dark:bg-none`;
  const heroPanelClassName =
    "border-white/85 bg-[linear-gradient(135deg,rgba(255,255,255,0.92),rgba(249,250,255,0.80))] shadow-[0_18px_48px_rgba(15,23,42,0.10)] backdrop-blur-md dark:!border-white/10 dark:!bg-[linear-gradient(135deg,rgba(30,41,59,0.92),rgba(15,23,42,0.94))] dark:text-slate-100 dark:shadow-[0_18px_44px_rgba(2,6,23,0.24)]";
  const chipClassName =
    "border-white/85 bg-[linear-gradient(135deg,rgba(255,255,255,0.98),rgba(247,248,255,0.84))] text-slate-700 shadow-sm dark:!border-white/10 dark:!bg-[linear-gradient(135deg,rgba(30,41,59,0.96),rgba(15,23,42,0.92))] dark:!text-slate-100";
  const actionButtonClassName =
    "inline-flex h-11 items-center justify-center gap-2 rounded-2xl border px-4 text-sm font-black shadow-[0_10px_28px_rgba(15,23,42,0.08)] transition hover:-translate-y-0.5 hover:shadow-[0_14px_32px_rgba(15,23,42,0.12)] dark:border-white/10 dark:bg-[linear-gradient(135deg,rgba(30,41,59,0.96),rgba(15,23,42,0.92))] dark:text-slate-50 dark:shadow-[0_10px_24px_rgba(2,6,23,0.22)] dark:hover:border-white/14 dark:hover:bg-[linear-gradient(135deg,rgba(39,50,70,0.98),rgba(20,28,45,0.94))]";
  const compactChipClassName =
    "inline-flex h-8 items-center justify-center rounded-full border px-3 text-[11px] font-black uppercase tracking-[0.14em]";
  const collectionFilters: Array<{ key: CollectionFilter; label: string }> = [
    { key: "all", label: t("buddySelection.modelFilters.all") },
    { key: "unlocked", label: t("buddySelection.modelFilters.unlocked") },
    { key: "locked", label: t("buddySelection.modelFilters.locked") },
  ];
  const rarityClassName: Record<ModelUiRarity, string> = {
    common: "border-slate-300/75 bg-slate-500/10 text-slate-700 dark:border-slate-500/45 dark:bg-slate-400/12 dark:text-slate-200",
    rare: "border-cyan-300/75 bg-cyan-500/10 text-cyan-700 dark:border-cyan-400/45 dark:bg-cyan-400/12 dark:text-cyan-200",
    epic: "border-violet-300/75 bg-violet-500/10 text-violet-700 dark:border-violet-400/45 dark:bg-violet-400/12 dark:text-violet-200",
    legendary: "border-amber-300/75 bg-amber-500/10 text-amber-700 dark:border-amber-400/45 dark:bg-amber-400/12 dark:text-amber-200",
  };
  const cardShellClassName: Record<ModelUiRarity, string> = {
    common: "border-slate-200/80 dark:border-slate-700/60",
    rare: "border-cyan-200/80 shadow-[0_18px_40px_rgba(34,211,238,0.10)] dark:border-cyan-400/22 dark:shadow-[0_18px_40px_rgba(8,145,178,0.16)]",
    epic: "border-violet-200/80 shadow-[0_18px_44px_rgba(168,85,247,0.12)] dark:border-violet-400/22 dark:shadow-[0_18px_44px_rgba(109,40,217,0.18)]",
    legendary: "border-amber-200/80 shadow-[0_18px_48px_rgba(245,158,11,0.16)] dark:border-amber-400/25 dark:shadow-[0_18px_48px_rgba(180,83,9,0.22)]",
  };

  function showGuestPrompt(feature: string) {
    setGuestPrompt(feature);
  }

  function handleSelectBuddy(id: Parameters<typeof selectBuddy>[0]) {
    if (isGuest) {
      showGuestPrompt(t("buddySelection.guestFeature.selectBuddy"));
      return;
    }
    selectBuddy(id);
    clearEquippedModel();
    navigate("/buddy-room");
  }

  function handleSelectCollectionModel(modelId: string) {
    if (isGuest) {
      showGuestPrompt(t("buddySelection.guestFeature.open3d"));
      return;
    }

    equipModel(modelId as Parameters<typeof equipModel>[0]);
    setSelectedCollectionModelId(modelId);
    navigate("/buddy-room");
  }

  function handleProtectedAction(feature: string, path: string) {
    if (isGuest) {
      showGuestPrompt(feature);
      return;
    }
    navigate(path);
  }

  const displayUserStats = {
    coins: userStats?.coins ?? 0,
    level: userStats?.level ?? activeBuddy.level,
    nextLevelXp: userStats?.nextLevelXp ?? activeBuddy.nextLevelXp,
    xp: userStats?.xp ?? activeBuddy.xp,
  };

  return (
    <div className="space-y-6 pt-6 lg:pt-10">
      {guestPrompt ? <GuestAuthPromptModal feature={guestPrompt} onClose={() => setGuestPrompt("")} /> : null}

      <div className={`hero-surface relative overflow-hidden rounded-[2rem] p-4 md:p-6 ${heroShellClassName}`}>
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(255,255,255,0.75),transparent_58%)] dark:hidden" />
        <div className="pointer-events-none absolute -left-14 top-10 h-44 w-44 rounded-full bg-rose-200/35 blur-3xl dark:hidden" />
        <div className="pointer-events-none absolute bottom-2 right-[24%] h-52 w-52 rounded-full bg-cyan-200/28 blur-3xl dark:hidden" />

        <div className="relative grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-center">
          <div className="relative">
            <p className="soft-chip dark:border-white/10 dark:bg-[linear-gradient(135deg,rgba(30,41,59,0.96),rgba(15,23,42,0.92))] dark:text-slate-100">
              {t("buddySelection.heroChip")}
            </p>
            <h1 className="mt-3 text-3xl font-black text-foreground dark:text-slate-50 md:text-4xl">{t("buddySelection.title")}</h1>
            <p className="mt-2 max-w-2xl text-base leading-7 text-muted-foreground dark:text-slate-300 md:text-lg">{t("buddySelection.description")}</p>

            <div className="mt-5 flex flex-wrap gap-2">
              {(Array.isArray(activeBuddy.tags) ? activeBuddy.tags : []).slice(0, 4).map((tag, index) => (
                <span className={`rounded-full border px-3 py-1 text-xs font-black uppercase tracking-[0.12em] ${chipClassName}`} key={`${activeBuddy.id}-${tag}-${index}`}>
                  {tag}
                </span>
              ))}
            </div>

            <div className="mt-5 grid gap-3 md:grid-cols-[minmax(0,220px)_repeat(3,minmax(0,1fr))]">
              <div className={`rounded-2xl border px-4 py-3 ${heroPanelClassName}`}>
                <p className="text-xs font-black uppercase tracking-[0.12em] text-muted-foreground dark:text-slate-300">{t("buddySelection.activeBuddy")}</p>
                <p className="mt-1 text-xl font-black text-foreground dark:text-slate-50">{activeBuddy.name}</p>
              </div>
              <div className={`rounded-2xl border px-4 py-3 ${heroPanelClassName}`}>
                <p className="text-xs font-black uppercase tracking-[0.12em] text-muted-foreground dark:text-slate-300">{t("buddySelection.userLevel")}</p>
                <p className="mt-1 text-xl font-black text-foreground dark:text-slate-50">Lv. {displayUserStats.level}</p>
              </div>
              <div className={`rounded-2xl border px-4 py-3 ${heroPanelClassName}`}>
                <p className="text-xs font-black uppercase tracking-[0.12em] text-muted-foreground dark:text-slate-300">{t("buddySelection.userXp")}</p>
                <p className="mt-1 text-xl font-black text-foreground dark:text-slate-50">
                  {displayUserStats.xp}/{displayUserStats.nextLevelXp}
                </p>
              </div>
              <div className={`rounded-2xl border px-4 py-3 ${heroPanelClassName}`}>
                <p className="text-xs font-black uppercase tracking-[0.12em] text-muted-foreground dark:text-slate-300">{t("buddySelection.coins")}</p>
                <p className="mt-1 text-xl font-black text-foreground dark:text-slate-50">{displayUserStats.coins.toLocaleString(locale)}</p>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button className="secondary-button" onClick={() => navigate("/buddy-room")} type="button">
                {t("buddySelection.goBuddyRoom")}
              </button>
              <button
                className={`${actionButtonClassName} bg-[linear-gradient(135deg,rgba(255,255,255,0.96),rgba(242,249,255,0.88))] text-slate-900 dark:text-slate-50`}
                onClick={() => handleProtectedAction(t("buddySelection.guestFeature.open3d"), "/buddy-3d")}
                type="button"
              >
                {t("buddySelection.open3d")}
              </button>
              <button
                className={`${actionButtonClassName} bg-[linear-gradient(135deg,rgba(255,255,255,0.96),rgba(246,244,255,0.9))] text-slate-900 dark:text-slate-50`}
                onClick={() => handleProtectedAction(t("buddySelection.guestFeature.viewAchievements"), "/achievements")}
                type="button"
              >
                {t("buddySelection.viewAchievements")}
              </button>
            </div>
          </div>

          <div className={`rounded-[1.75rem] border p-3 backdrop-blur ${heroPanelClassName}`}>
            <Buddy3DStage
              accent={activeBuddy.accent}
              fallbackEmoji={activeBuddy.emoji}
              fallbackImage={activeBuddy.fallbackImage}
              gradient={activeBuddy.gradient}
              mood={activeBuddy.mood}
              selected
              stageVariant="room"
              variant={activeBuddy.id as any}
            />
          </div>
        </div>
      </div>

      <BuddySelectionGrid buddies={allBuddies as any} onSelect={handleSelectBuddy} selectedBuddyId={selected2DBuddyId} />

      <section className="space-y-4">
        <CompactSectionHeader
          action={<Bot className="text-brand-700 dark:text-violet-200" size={22} />}
          description={t("buddySelection.collectionDescription")}
          title={t("buddySelection.modelCollectionTitle")}
        />

        {allCollectionModels.length ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[1.6rem] border border-border/80 bg-card/75 p-3 shadow-soft backdrop-blur dark:border-white/10 dark:bg-slate-900/70">
              <div className="flex flex-wrap gap-2">
                {collectionFilters.map((filter) => {
                  const active = collectionFilter === filter.key;
                  return (
                    <button
                      className={`h-9 rounded-full px-4 text-sm font-black transition ${
                        active
                          ? "bg-foreground text-background shadow-sm dark:bg-white dark:text-slate-950"
                          : "border border-border/80 bg-background/70 text-muted-foreground hover:border-primary/25 hover:text-foreground dark:border-white/12 dark:bg-white/[0.03] dark:text-slate-300 dark:hover:border-white/20 dark:hover:text-white"
                      }`}
                      key={filter.key}
                      onClick={() => setCollectionFilter(filter.key)}
                      type="button"
                    >
                      {filter.label}
                    </button>
                  );
                })}
              </div>
              <span className="inline-flex h-9 items-center justify-center rounded-full border border-border/80 bg-background/70 px-3 text-xs font-black text-muted-foreground dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-300">
                {t("buddySelection.optionsCount", { count: filteredCollectionModels.length })}
              </span>
            </div>

            {filteredCollectionModels.length ? (
              <div className="grid auto-rows-fr gap-5 md:grid-cols-2 xl:grid-cols-3">
                {filteredCollectionModels.map((model) => {
                  const isLocked = !model.isUnlocked;
                  const isUsing = model.isActive;
                  const rarityLabel = t(`buddySelection.rarity.${model.rarity}`);
                  const statusLabel = t(`buddySelection.modelStatus.${model.status}`);

                  return (
                    <div
                      className={`group relative flex h-full flex-col overflow-hidden rounded-[1.8rem] border bg-[linear-gradient(180deg,rgba(255,255,255,0.96),rgba(248,250,252,0.92))] p-4 text-left shadow-[0_20px_50px_rgba(15,23,42,0.08)] transition hover:-translate-y-1 hover:shadow-[0_24px_60px_rgba(15,23,42,0.12)] dark:bg-[linear-gradient(180deg,rgba(15,23,42,0.98),rgba(17,24,39,0.98))] ${
                        cardShellClassName[model.rarity]
                      } ${selectedCollectionModelId === model.id ? "ring-2 ring-primary/35 dark:ring-violet-300/35" : ""}`}
                      key={model.id}
                      onClick={() => {
                        if (isLocked) {
                          setSelectedCollectionModelId(model.id);
                          return;
                        }
                        handleSelectCollectionModel(model.id);
                      }}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          if (isLocked) {
                            setSelectedCollectionModelId(model.id);
                            return;
                          }
                          handleSelectCollectionModel(model.id);
                        }
                      }}
                      role="button"
                      tabIndex={0}
                    >
                      <div className="absolute inset-x-10 top-4 h-16 rounded-full bg-white/80 blur-3xl dark:bg-violet-400/10" />

                      <div className="relative rounded-[1.45rem] border border-white/70 bg-[radial-gradient(circle_at_top,rgba(255,255,255,0.92),transparent_45%),linear-gradient(180deg,rgba(241,245,249,0.96),rgba(255,255,255,0.84))] px-4 py-4 dark:border-white/8 dark:bg-[radial-gradient(circle_at_top,rgba(148,163,184,0.16),transparent_45%),linear-gradient(180deg,rgba(17,24,39,0.98),rgba(15,23,42,0.98))]">
                        <div className="flex flex-col gap-3">
                          <div className="min-w-0">
                            <h3 className="truncate text-xl font-black text-foreground dark:text-slate-50">{model.name}</h3>
                            <p className="mt-1 text-xs font-black uppercase tracking-[0.14em] text-muted-foreground">{rarityLabel}</p>
                          </div>
                          <span
                            className={`max-w-full self-start whitespace-nowrap ${compactChipClassName} ${
                              model.status === "using"
                                ? "border-emerald-300/75 bg-emerald-500/10 text-emerald-700 dark:border-emerald-400/45 dark:bg-emerald-400/12 dark:text-emerald-200"
                                : model.status === "selected"
                                  ? "border-primary/40 bg-primary/10 text-primary dark:border-violet-300/45 dark:bg-violet-400/12 dark:text-violet-200"
                                  : rarityClassName[model.rarity]
                            }`}
                          >
                            {statusLabel}
                          </span>
                        </div>
                        </div>

                      <div className="relative mt-4 flex flex-1 flex-col px-1 pb-1">
                        <div className="mt-auto pt-2">
                          {isLocked ? (
                            <button
                              className={`${actionButtonClassName} border-border/80 bg-background/80 text-foreground dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-100 w-full`}
                              onClick={(event) => {
                                event.stopPropagation();
                                navigate("/buddy-3d");
                              }}
                              type="button"
                            >
                              <Lock size={16} />
                              {t("buddySelection.unlockFromStore")}
                            </button>
                          ) : (
                            <button
                              className={`${isUsing ? `${actionButtonClassName} w-full border-border/80 bg-background/80 text-foreground dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-100` : `${actionButtonClassName} w-full border-transparent bg-[linear-gradient(135deg,rgba(111,92,255,0.96),rgba(87,72,227,0.95))] text-white shadow-[0_14px_32px_rgba(99,102,241,0.28)]`}`}
                              disabled={isUsing}
                              onClick={(event) => {
                                event.stopPropagation();
                                if (isUsing) {
                                  return;
                                }
                                handleSelectCollectionModel(model.id);
                              }}
                              type="button"
                            >
                              {isUsing ? t("buddySelection.modelStatus.using") : t("buddySelection.selectModel")}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <Card className="p-5">
                <TextClamp className="text-sm font-semibold text-muted-foreground" lines={2} title={t("buddySelection.emptyFilteredModels")}>
                  {t("buddySelection.emptyFilteredModels")}
                </TextClamp>
              </Card>
            )}
          </div>
        ) : (
          <Card className="p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <TextClamp className="text-sm font-semibold text-muted-foreground" lines={2} title={t("buddySelection.emptyOwnedModels")}>
                {t("buddySelection.emptyOwnedModels")}
              </TextClamp>
              <button className="secondary-button" onClick={() => navigate("/buddy-3d")} type="button">
                <Lock size={18} />
                {t("buddySelection.open3d")}
              </button>
            </div>
          </Card>
        )}
      </section>

      <section className="space-y-4">
        <CompactSectionHeader
          action={<ImageIcon className="text-brand-700 dark:text-violet-200" size={22} />}
          description={t("buddySelection.backgroundCollectionDescription")}
          title={t("buddySelection.ownedBackgroundsTitle")}
        />

        {ownedBackgrounds.length ? (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {ownedBackgrounds.map((background) => {
              const isSelected = selectedBackgroundId === background.id;

              return (
                <Card className="p-4" key={background.id}>
                  <div className="overflow-hidden rounded-[1.25rem] border border-border bg-muted">
                    <img alt={background.name} className="h-40 w-full object-cover" src={background.imageUrl} />
                  </div>

                  <div className="mt-4 flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <h3 className="text-xl font-black text-foreground">{background.name}</h3>
                    </div>
                    <span className="rounded-full bg-emerald-500/12 px-3 py-1 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                      {isSelected ? t("store.using") : t("store.unlocked")}
                    </span>
                  </div>

                  <button
                    className={`${isSelected ? "secondary-button" : "primary-button"} mt-5 w-full`}
                    onClick={() => {
                      if (isGuest) {
                        showGuestPrompt(t("buddySelection.guestFeature.open3d"));
                        return;
                      }
                      selectBackground(background.id);
                    }}
                    type="button"
                  >
                    {isSelected ? (
                      <>
                        <BadgeCheck size={18} />
                        {t("store.backgroundUsing")}
                      </>
                    ) : (
                      <>
                        <ImageIcon size={18} />
                        {t("store.chooseBackground")}
                      </>
                    )}
                  </button>
                </Card>
              );
            })}
          </div>
        ) : (
          <Card className="p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <TextClamp className="text-sm font-semibold text-muted-foreground" lines={2} title={t("buddySelection.emptyOwnedBackgrounds")}>
                {t("buddySelection.emptyOwnedBackgrounds")}
              </TextClamp>
              <button className="secondary-button" onClick={() => navigate("/buddy-3d")} type="button">
                <Lock size={18} />
                {t("buddySelection.open3d")}
              </button>
            </div>
          </Card>
        )}
      </section>
    </div>
  );
}
