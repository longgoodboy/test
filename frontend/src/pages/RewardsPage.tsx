import {
  Award,
  BadgeCheck,
  BookOpenCheck,
  Brain,
  CalendarCheck2,
  CheckCircle2,
  Crown,
  Flame,
  Gem,
  Medal,
  Rocket,
  ShieldCheck,
  Sparkles,
  Star,
  Target,
  Trophy,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { CompactSectionHeader } from "../components/CompactSectionHeader";
import { Card } from "../components/Card";
import { TextClamp } from "../components/TextClamp";
import { useCompanionModelStore } from "../components/buddy/useCompanionModelStore";
import { useBuddyRoomPreferences } from "../components/buddy/useBuddyRoomPreferences";
import { useUserStats } from "../features/user-stats/UserStatsProvider";
import { getLocalizedBackgroundContent, getLocalizedBuddyContent } from "../i18n/contentLocalization";
import { claimAchievement, getAchievements } from "../services/achievementsApi";
import type { Achievement } from "../services/types";

type RewardItem = Achievement & {
  previewImage?: string;
};

type AchievementVisual = {
  Icon: LucideIcon;
  cardClass: string;
  iconClass: string;
};

const iconByName: Record<string, LucideIcon> = {
  Award,
  BadgeCheck,
  BookOpenCheck,
  Brain,
  CalendarCheck2,
  Crown,
  Flame,
  Gem,
  Medal,
  Rocket,
  ShieldCheck,
  Sparkles,
  Star,
  Target,
  Trophy,
};

const achievementPalette: AchievementVisual[] = [
  { Icon: Medal, cardClass: "border-cyan-400/35", iconClass: "bg-cyan-500 text-white shadow-lg shadow-cyan-500/25" },
  { Icon: Flame, cardClass: "border-orange-400/35", iconClass: "bg-orange-500 text-white shadow-lg shadow-orange-500/25" },
  { Icon: BookOpenCheck, cardClass: "border-fuchsia-400/35", iconClass: "bg-fuchsia-500 text-white shadow-lg shadow-fuchsia-500/25" },
  { Icon: Crown, cardClass: "border-amber-400/35", iconClass: "bg-amber-500 text-slate-950 shadow-lg shadow-amber-500/25" },
  { Icon: Gem, cardClass: "border-emerald-400/35", iconClass: "bg-emerald-500 text-white shadow-lg shadow-emerald-500/25" },
  { Icon: Rocket, cardClass: "border-sky-400/35", iconClass: "bg-sky-500 text-white shadow-lg shadow-sky-500/25" },
  { Icon: Star, cardClass: "border-pink-400/35", iconClass: "bg-pink-500 text-white shadow-lg shadow-pink-500/25" },
  { Icon: ShieldCheck, cardClass: "border-lime-400/35", iconClass: "bg-lime-500 text-slate-950 shadow-lg shadow-lime-500/25" },
];

export function RewardsPage() {
  const { t, i18n } = useTranslation();
  const locale = i18n.language.startsWith("en") ? "en-US" : "vi-VN";
  const { isRewardEquipped, setChasamSkinId } = useBuddyRoomPreferences();
  const { refreshStats, stats } = useUserStats();
  const { roomBackgrounds, selectedBackgroundId, storeCompanionModels } = useCompanionModelStore();
  const [rewards, setRewards] = useState<RewardItem[]>([]);
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const localizedModels = storeCompanionModels.map((model) => getLocalizedBuddyContent(model, i18n.language));
  const localizedBackgrounds = roomBackgrounds.map((background) => getLocalizedBackgroundContent(background, i18n.language));

  useEffect(() => {
    let cancelled = false;

    getAchievements()
      .then((achievements) => {
        if (cancelled) return;
        setRewards(achievements);
      })
      .catch(() => {
        if (cancelled) return;
        setRewards([]);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  async function handleClaim(reward: RewardItem) {
    if (!reward.unlocked || reward.isClaimed || claimingId) return;

    setClaimingId(reward.id);
    setStatusMessage(null);
    try {
      const claimed = await claimAchievement(reward.id);
      setRewards((current) => current.map((item) => (item.id === claimed.id ? { ...item, ...claimed } : item)));
      setStatusMessage(t("rewards.claimSuccess", { title: localizeTitle(claimed) }));
      await refreshStats({ silent: true, trigger: "manual" });
    } catch {
      setStatusMessage(t("rewards.claimFailed"));
    } finally {
      setClaimingId(null);
    }
  }

  function localizeTitle(reward: RewardItem) {
    const key = reward.titleKey ?? `rewardsAchievements.${reward.id}.title`;
    return t(key, { defaultValue: reward.name ?? reward.title ?? t("rewards.defaultTitle") });
  }

  function localizeDescription(reward: RewardItem) {
    const key = reward.descriptionKey ?? `rewardsAchievements.${reward.id}.description`;
    return t(key, { defaultValue: reward.description ?? t("rewards.defaultDescription") });
  }

  function getModelDescription(description: string) {
    const normalized = description.trim().toLowerCase();
    if (normalized.startsWith("model vrm ")) {
      return "";
    }
    return description;
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-3xl font-black text-foreground">{t("rewards.title")}</h1>
          <TextClamp className="mt-2 text-sm font-semibold leading-6 text-muted-foreground" lines={1} title={t("rewards.description")}>
            {t("rewards.description")}
          </TextClamp>
        </div>
        <div className="rounded-2xl border border-border/70 bg-card px-5 py-3 font-black text-brand-700 shadow-sm dark:text-violet-200">
          {t("rewards.coins", { value: (stats?.coins ?? 0).toLocaleString(locale) })}
        </div>
      </div>

      {statusMessage ? (
        <p className="rounded-xl border border-border/70 bg-card px-4 py-3 text-sm font-bold text-foreground" role="status">
          {statusMessage}
        </p>
      ) : null}

      <section className="space-y-4">
        <CompactSectionHeader action={<BadgeCheck className="text-brand-700 dark:text-violet-200" size={22} />} description={t("rewards.badgeDescription")} title={t("rewards.badgeTitle")} />

        <section className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {rewards.map((reward, index) => {
            const visual = achievementPalette[index % achievementPalette.length] ?? achievementPalette[0];
            const Icon = (reward.icon ? iconByName[reward.icon] : null) ?? visual.Icon;
            const isEquipped = isRewardEquipped(reward.id);
            const canEquip = reward.id === "chasam-maneki" && reward.unlocked;
            const title = localizeTitle(reward);
            const description = localizeDescription(reward);
            const typeLabel = t(`rewards.types.${reward.type}`, { defaultValue: t("rewards.badgeTypeFallback") });
            const price = reward.price ?? reward.rewardCoins ?? 100;
            const canClaim = reward.unlocked && !reward.isClaimed && reward.type === "badge";
            const progress = Math.min(reward.progress ?? 0, reward.target ?? 0);

            return (
              <Card className={`${visual.cardClass} ${reward.unlocked ? "p-5" : "p-5 opacity-95"}`} key={reward.id}>
                <div className="flex items-start justify-between gap-4">
                  {reward.previewImage ? (
                    <img
                      alt={title}
                      className="h-14 w-14 rounded-2xl border border-border/70 bg-muted object-cover object-top"
                      src={reward.previewImage}
                    />
                  ) : (
                    <div className={`grid h-14 w-14 place-items-center rounded-2xl ring-4 ring-background ${visual.iconClass}`}>
                      <Icon size={28} strokeWidth={2.4} />
                    </div>
                  )}
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-bold ${
                      reward.unlocked
                        ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                        : "bg-amber-500/12 text-amber-700 dark:text-amber-300"
                    }`}
                  >
                    {reward.unlocked ? t("rewards.unlocked") : t("rewards.locked")}
                  </span>
                </div>

                <h2 className="mt-5 text-xl font-black text-foreground">{title}</h2>
                <p className="mt-1 text-sm font-semibold text-muted-foreground">{typeLabel}</p>
                <TextClamp className="mt-3 min-h-[48px] text-sm font-semibold leading-6 text-muted-foreground" lines={2} title={description}>
                  {description}
                </TextClamp>

                {typeof reward.target === "number" && reward.target > 0 ? (
                  <p className="mt-3 text-xs font-bold text-muted-foreground">
                    {t("rewards.progress", { progress, target: reward.target })}
                  </p>
                ) : null}

                {isEquipped ? (
                  <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-pink-500/12 px-3 py-2 text-xs font-black uppercase tracking-[0.12em] text-pink-700 dark:text-pink-300">
                    <CheckCircle2 size={14} />
                    {t("rewards.equipped")}
                  </div>
                ) : null}

                <button
                  className={reward.unlocked ? "secondary-button mt-6 w-full justify-center" : "primary-button mt-6 w-full justify-center"}
                  disabled={claimingId === reward.id || (!canClaim && !canEquip)}
                  onClick={() => {
                    if (canClaim) {
                      void handleClaim(reward);
                      return;
                    }
                    if (canEquip) setChasamSkinId(isEquipped ? "default" : "maneki");
                  }}
                  type="button"
                >
                  {claimingId === reward.id
                    ? t("rewards.claiming")
                    : canClaim
                      ? t("rewards.claimReward", { coins: reward.rewardCoins ?? 0, xp: reward.rewardXp ?? 0 })
                      : reward.unlocked
                    ? canEquip
                      ? isEquipped
                        ? (
                            <>
                              <Sparkles size={18} />
                              {t("rewards.equipped")}
                            </>
                          )
                        : (
                            <>
                              <Sparkles size={18} />
                              {t("rewards.equipSkin")}
                            </>
                          )
                      : t("rewards.claimed")
                    : reward.type === "badge"
                      ? t("rewards.locked")
                      : t("rewards.unlockWithCoins", { price })}
                </button>
              </Card>
            );
          })}
        </section>
      </section>

      <section className="space-y-6">
        <CompactSectionHeader action={<Sparkles className="text-brand-700 dark:text-violet-200" size={22} />} description={t("rewards.badgeDescription")} title={t("store.models")} />

        <section className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {localizedModels.map((model, index) => {
            const visual = achievementPalette[index % achievementPalette.length] ?? achievementPalette[0];
            const Icon = visual.Icon;
            const description = getModelDescription(model.description ?? "");

            return (
              <Card className={`${visual.cardClass} p-5 ${model.unlocked ? "" : "opacity-95"}`} key={`model-${model.id}`}>
                <div className="flex items-start justify-between gap-4">
                  <div className={`grid h-14 w-14 place-items-center rounded-2xl ring-4 ring-background ${visual.iconClass}`}>
                    <Icon size={28} strokeWidth={2.4} />
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-bold ${
                      model.unlocked
                        ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                        : "bg-amber-500/12 text-amber-700 dark:text-amber-300"
                    }`}
                  >
                    {model.unlocked ? t("rewards.owned") : t("rewards.unlockWithCoins", { price: model.price ?? 0 })}
                  </span>
                </div>

                <h3 className="mt-5 text-xl font-black text-foreground">{model.name}</h3>
                <p className="mt-1 text-sm font-semibold text-muted-foreground">{t("store.models")}</p>
                {description ? (
                  <TextClamp className="mt-3 min-h-[48px] text-sm font-semibold leading-6 text-muted-foreground" lines={2} title={description}>
                    {description}
                  </TextClamp>
                ) : null}
              </Card>
            );
          })}
        </section>
      </section>

      <section className="space-y-6">
        <CompactSectionHeader action={<Star className="text-brand-700 dark:text-violet-200" size={22} />} description={t("rewards.defaultDescription")} title={t("store.backgrounds")} />

        <section className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {localizedBackgrounds.map((background) => (
            <Card className={`p-4 ${background.unlocked ? "" : "opacity-95"}`} key={`background-${background.id}`}>
              <div className="overflow-hidden rounded-[1.25rem] border border-border bg-muted">
                <img alt={background.name} className="h-40 w-full object-cover" src={background.imageUrl} />
              </div>

              <div className="mt-4 flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <h3 className="text-xl font-black text-foreground">{background.name}</h3>
                  <p className="mt-1 text-sm font-semibold text-muted-foreground">{t("rewards.types.theme")}</p>
                </div>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-bold ${
                    background.unlocked
                      ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                      : "bg-amber-500/12 text-amber-700 dark:text-amber-300"
                  }`}
                >
                  {background.unlocked
                    ? background.id === selectedBackgroundId
                      ? t("rewards.equipped")
                      : t("rewards.owned")
                    : t("rewards.unlockWithCoins", { price: background.price ?? 0 })}
                </span>
              </div>

              <TextClamp className="mt-3 min-h-[48px] text-sm font-semibold leading-6 text-muted-foreground" lines={2} title={background.description}>
                {background.description}
              </TextClamp>
            </Card>
          ))}
        </section>
      </section>
    </div>
  );
}
