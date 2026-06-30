import { BadgeCheck, Brain, Camera, Cloud, Dumbbell, Footprints, Frown, Hand, Heart, MoonStar, PartyPopper, RotateCw, Search, Settings2, Sparkles, Waves } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { BuddyActionSettingsModal } from "./BuddyActionSettingsModal";
import { BUDDY_ACTION_BY_ID } from "./actions/buddyActionsRegistry";
import type { BuddyUnlockProgress } from "./actions/buddyUnlockService";

const icons: Record<string, LucideIcon> = { badge: BadgeCheck, brain: Brain, camera: Camera, circle: BadgeCheck, cloud: Cloud, dumbbell: Dumbbell, footprints: Footprints, frown: Frown, hand: Hand, heart: Heart, moon: MoonStar, party: PartyPopper, rotate: RotateCw, search: Search, sparkles: Sparkles, waves: Waves };

type Props = {
  actionLocked: boolean;
  availableAnimationClips: string[];
  autoActionEnabled: boolean;
  currentAction: string;
  currentModelId?: string;
  onActionSelect: (actionId: string) => void;
  onSlotsChange: (actionIds: string[]) => void;
  onToggleAutoAction: () => void;
  progress: BuddyUnlockProgress;
  quickActionSlots: string[];
  unlockedActionIds: string[];
};

export function BuddyQuickActions(props: Props) {
  const { t } = useTranslation();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const orderedSlots = props.quickActionSlots.includes("pose")
    ? ["pose", ...props.quickActionSlots.filter((actionId) => actionId !== "pose")]
    : props.quickActionSlots;

  return (
    <div className="mt-4">
      <div className="mb-2 flex items-center justify-end gap-2">
        <button
          aria-pressed={props.autoActionEnabled}
          className={`inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-black transition sm:text-sm ${props.autoActionEnabled ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground hover:bg-muted"}`}
          onClick={props.onToggleAutoAction}
          title={t("buddy.actions.autoAction")}
          type="button"
        >
          <Sparkles size={16} />
          <span>{t("buddy.actions.autoAction")}</span>
        </button>
      </div>

      <div className="grid grid-cols-5 gap-2" data-onboarding="buddy-room-action">
        {orderedSlots.map((actionId) => {
          const definition = BUDDY_ACTION_BY_ID.get(actionId) ?? BUDDY_ACTION_BY_ID.get("pose")!;
          const Icon = icons[definition.icon] ?? Sparkles;
          const active = props.currentAction === definition.animationClip;
          return (
            <button
              className={`flex min-h-[62px] min-w-0 flex-col items-center justify-center gap-1 rounded-lg border px-1.5 py-2 text-center text-[10px] font-black transition sm:text-xs ${active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground hover:bg-muted"}`}
              disabled={props.actionLocked && !active}
              key={definition.id}
              onClick={() => {
                if (props.actionLocked) return;
                props.onActionSelect(definition.id);
              }}
              type="button"
            >
              <Icon size={17} />
              <span className="line-clamp-2 leading-tight">{t(definition.labelKey)}</span>
            </button>
          );
        })}
        <button
          aria-label={t("buddy.actions.openSettings")}
          className="grid min-h-[62px] place-items-center rounded-lg border border-border bg-card text-foreground transition hover:bg-muted"
          onClick={() => setSettingsOpen(true)}
          title={t("buddy.actions.openSettings")}
          type="button"
        >
          <Settings2 size={20} />
        </button>
      </div>

      {settingsOpen ? (
        <BuddyActionSettingsModal
          availableAnimationClips={props.availableAnimationClips}
          currentModelId={props.currentModelId}
          initialSlots={props.quickActionSlots}
          onClose={() => setSettingsOpen(false)}
          onSave={(actionIds) => { props.onSlotsChange(actionIds); setSettingsOpen(false); }}
          progress={props.progress}
          unlockedActionIds={props.unlockedActionIds}
        />
      ) : null}
    </div>
  );
}
