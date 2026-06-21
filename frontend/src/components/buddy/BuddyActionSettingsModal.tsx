import { createPortal } from "react-dom";
import { useEffect, useMemo, useState } from "react";
import { Check, LockKeyhole, Search, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { BUDDY_ACTIONS_REGISTRY, type BuddyActionCategory } from "./actions/buddyActionsRegistry";
import { getBuddyUnlockDescriptionKey, type BuddyUnlockProgress } from "./actions/buddyUnlockService";

type Props = {
  availableAnimationClips: string[];
  currentModelId?: string;
  initialSlots: string[];
  onClose: () => void;
  onSave: (actionIds: string[]) => void;
  progress: BuddyUnlockProgress;
  unlockedActionIds: string[];
};

const categories: Array<"all" | BuddyActionCategory | "locked"> = ["all", "emotion", "study", "fun", "special", "locked"];

export function BuddyActionSettingsModal({ availableAnimationClips, currentModelId, initialSlots, onClose, onSave, progress, unlockedActionIds }: Props) {
  const { t } = useTranslation();
  const [selected, setSelected] = useState(initialSlots.slice(0, 4));
  const [category, setCategory] = useState<(typeof categories)[number]>("all");
  const [query, setQuery] = useState("");

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const actions = useMemo(() => BUDDY_ACTIONS_REGISTRY.filter((item) => item.isManualSelectable).filter((item) => {
    const unlocked = unlockedActionIds.includes(item.id);
    const matchesCategory = category === "all" || (category === "locked" ? !unlocked : item.category === category);
    const label = t(item.labelKey).toLocaleLowerCase();
    return matchesCategory && label.includes(query.trim().toLocaleLowerCase());
  }), [category, query, t, unlockedActionIds]);

  const toggleAction = (actionId: string) => {
    setSelected((current) => {
      if (current.includes(actionId)) return current.filter((id) => id !== actionId);
      if (current.length >= 4) return current;
      return [...current, actionId];
    });
  };

  return createPortal(
    <div aria-modal="true" className="fixed inset-0 z-[160] grid place-items-center bg-slate-950/60 p-3 backdrop-blur-sm" role="dialog">
      <div className="flex max-h-[min(88dvh,760px)] w-full max-w-3xl flex-col overflow-hidden rounded-lg border border-border bg-card text-card-foreground shadow-2xl">
        <header className="flex items-start justify-between gap-4 border-b border-border px-5 py-4">
          <div>
            <h2 className="text-lg font-black">{t("buddy.actions.settingsTitle")}</h2>
            <p className="mt-1 text-sm font-semibold text-muted-foreground">{t("buddy.actions.settingsDescription", { count: selected.length })}</p>
          </div>
          <button aria-label={t("buddy.actions.close")} className="grid h-9 w-9 place-items-center rounded-lg border border-border hover:bg-muted" onClick={onClose} type="button"><X size={18} /></button>
        </header>

        <div className="space-y-3 border-b border-border px-5 py-4">
          <label className="flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-2">
            <Search className="text-muted-foreground" size={17} />
            <input className="min-w-0 flex-1 bg-transparent text-sm font-semibold outline-none" onChange={(event) => setQuery(event.target.value)} placeholder={t("buddy.actions.searchPlaceholder")} value={query} />
          </label>
          <div className="no-scrollbar flex gap-2 overflow-x-auto">
            {categories.map((item) => (
              <button className={`shrink-0 rounded-lg px-3 py-2 text-xs font-black ${category === item ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground"}`} key={item} onClick={() => setCategory(item)} type="button">
                {t(`buddy.actions.categories.${item}`)}
              </button>
            ))}
          </div>
        </div>

        <div className="grid flex-1 gap-2 overflow-y-auto p-5 sm:grid-cols-2">
          {actions.map((item) => {
            const unlocked = unlockedActionIds.includes(item.id);
            const compatible = item.compatibleModels === "all" || Boolean(currentModelId && item.compatibleModels.includes(currentModelId));
            const clipAvailable = !availableAnimationClips.length || availableAnimationClips.includes(item.animationClip);
            const disabled = !unlocked || !compatible || !clipAvailable;
            const isSelected = selected.includes(item.id);
            return (
              <button
                className={`flex min-h-[92px] items-start gap-3 rounded-lg border p-3 text-left transition ${isSelected ? "border-primary bg-primary/10" : "border-border bg-background hover:bg-muted/70"} disabled:cursor-not-allowed disabled:opacity-60`}
                disabled={disabled}
                key={item.id}
                onClick={() => toggleAction(item.id)}
                type="button"
              >
                <span className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg ${isSelected ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>{isSelected ? <Check size={16} /> : disabled ? <LockKeyhole size={15} /> : null}</span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2 font-black">
                    {t(item.labelKey)}
                    <span className="rounded bg-muted px-1.5 py-0.5 text-[9px] uppercase tracking-wide text-muted-foreground">{t(`buddy.actions.scope.${item.scope}`)}</span>
                  </span>
                  <span className="mt-1 block text-xs font-semibold leading-5 text-muted-foreground">
                    {!compatible ? t("buddy.actions.incompatible") : !clipAvailable ? t("buddy.actions.clipUnavailable") : unlocked ? t("buddy.actions.unlocked") : t(getBuddyUnlockDescriptionKey(item), {
                      level: item.requiredLevel,
                      streak: item.requiredStreak,
                      coins: item.requiredCoins,
                      quest: item.requiredQuestId,
                      achievement: item.requiredAchievementId,
                      model: item.requiredModelId,
                      currentLevel: progress.level,
                    })}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        <footer className="flex items-center justify-between gap-3 border-t border-border px-5 py-4">
          <span className="text-xs font-bold text-muted-foreground">{t("buddy.actions.selectedCount", { count: selected.length })}</span>
          <button className="primary-button" disabled={selected.length !== 4} onClick={() => onSave(selected)} type="button">{t("buddy.actions.save")}</button>
        </footer>
      </div>
    </div>,
    document.body,
  );
}
