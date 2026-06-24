import { BadgeCheck, Bot, Image as ImageIcon, Lock, Sparkles } from "lucide-react";
import { useState } from "react";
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

export function BuddySelectionPage() {
  const { t, i18n } = useTranslation();
  const locale = i18n.language.startsWith("en") ? "en-US" : "vi-VN";
  const { mode } = useAuth();
  const { stats: userStats } = useUserStats();
  const { activeBuddy, activeBuddyId, allBuddies, selectBuddy } = useActiveBuddy();
  const { disableBuddy3D, equipModel, equippedModelId, isBuddy3DEnabled, roomBackgrounds, selectBackground, selectedBackgroundId, storeCompanionModels } =
    useCompanionModelStore();
  const navigate = useNavigate();
  const [guestPrompt, setGuestPrompt] = useState("");
  const isGuest = mode === "guest";
  const localizedModels = storeCompanionModels.map((model) => getLocalizedBuddyContent(model, i18n.language));
  const localizedBackgrounds = roomBackgrounds.map((background) => getLocalizedBackgroundContent(background, i18n.language));
  const ownedModels = localizedModels.filter((model) => model.unlocked);
  const ownedBackgrounds = localizedBackgrounds.filter((background) => background.unlocked);

  const heroShellClassName = `bg-gradient-to-br ${activeBuddy.gradient} shadow-[0_26px_80px_rgba(15,23,42,0.10)] dark:bg-none`;
  const heroPanelClassName =
    "border-white/85 bg-[linear-gradient(135deg,rgba(255,255,255,0.92),rgba(249,250,255,0.80))] shadow-[0_18px_48px_rgba(15,23,42,0.10)] backdrop-blur-md dark:!border-white/10 dark:!bg-[linear-gradient(135deg,rgba(30,41,59,0.92),rgba(15,23,42,0.94))] dark:text-slate-100 dark:shadow-[0_18px_44px_rgba(2,6,23,0.24)]";
  const chipClassName =
    "border-white/85 bg-[linear-gradient(135deg,rgba(255,255,255,0.98),rgba(247,248,255,0.84))] text-slate-700 shadow-sm dark:!border-white/10 dark:!bg-[linear-gradient(135deg,rgba(30,41,59,0.96),rgba(15,23,42,0.92))] dark:!text-slate-100";
  const actionButtonClassName =
    "inline-flex items-center justify-center rounded-2xl border px-5 py-3 text-sm font-black shadow-[0_10px_28px_rgba(15,23,42,0.08)] transition hover:-translate-y-0.5 hover:shadow-[0_14px_32px_rgba(15,23,42,0.12)] dark:border-white/10 dark:bg-[linear-gradient(135deg,rgba(30,41,59,0.96),rgba(15,23,42,0.92))] dark:text-slate-50 dark:shadow-[0_10px_24px_rgba(2,6,23,0.22)] dark:hover:border-white/14 dark:hover:bg-[linear-gradient(135deg,rgba(39,50,70,0.98),rgba(20,28,45,0.94))]";

  function showGuestPrompt(feature: string) {
    setGuestPrompt(feature);
  }

  function handleSelectBuddy(id: Parameters<typeof selectBuddy>[0]) {
    if (isGuest) {
      showGuestPrompt(t("buddySelection.guestFeature.selectBuddy"));
      return;
    }
    selectBuddy(id);
    disableBuddy3D();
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

      <BuddySelectionGrid buddies={allBuddies as any} onSelect={handleSelectBuddy} selectedBuddyId={activeBuddyId} />

      <section className="space-y-4">
        <CompactSectionHeader action={<Bot className="text-brand-700 dark:text-violet-200" size={22} />} description={t("buddySelection.collectionDescription")} title={t("buddySelection.ownedModelsTitle")} />

        {ownedModels.length ? (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {ownedModels.map((model) => {
              const isEquipped = equippedModelId === model.id;
              const isActive = isEquipped && isBuddy3DEnabled;

              return (
                <Card className="p-5" key={model.id}>
                  <div className="flex items-start justify-between gap-4">
                    <div className="grid h-14 w-14 place-items-center rounded-2xl bg-brand-500/12 text-brand-700 dark:text-violet-200">
                      <Sparkles size={24} />
                    </div>
                    <span className="rounded-full bg-emerald-500/12 px-3 py-1 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                      {isActive ? t("store.using") : isEquipped ? t("store.selected") : t("store.unlocked")}
                    </span>
                  </div>

                  <h3 className="mt-5 text-xl font-black text-foreground">{model.name}</h3>

                  <button
                    className={`${isActive ? "secondary-button" : "primary-button"} mt-6 w-full`}
                    onClick={() => {
                      if (isGuest) {
                        showGuestPrompt(t("buddySelection.guestFeature.open3d"));
                        return;
                      }
                      equipModel(model.id);
                    }}
                    type="button"
                  >
                    {isActive ? (
                      <>
                        <BadgeCheck size={18} />
                        {t("store.usingInRoom")}
                      </>
                    ) : (
                      <>
                        <Sparkles size={18} />
                        {t("store.chooseModel")}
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
