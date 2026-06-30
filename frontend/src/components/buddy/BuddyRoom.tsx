import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { BuddyQuickActions } from "./BuddyQuickActions";
import { Buddy3DStage } from "./Buddy3DStage";
import type { BuddySceneState } from "./BuddyScene";
import { BuddyStatusPanel } from "./BuddyStatusPanel";
import { BUDDY_ACTION_BY_ID, SAFE_IDLE_ACTIONS } from "./actions/buddyActionsRegistry";
import { getTouchFallbackCandidates, resolveTouchReaction } from "./actions/buddyTouchReactions";
import { useBuddyReaction } from "./actions/useBuddyReaction";
import { getBuddyAutoActionsEnabled, getBuddyQuickActionSlots, saveBuddyAutoActionsEnabled, saveBuddyQuickActionSlots, syncUnlockedBuddyActions, type BuddyUnlockProgress } from "./actions/buddyUnlockService";
import type { BuddyActionIntent, BuddyInteractionZone, BuddyReactionEvent, ResolvedBuddyAction } from "./actions/buddyActionResolver";
import { resolveCanonicalVRMUrl } from "./config/buddyModels";
import type { BuddyExpression } from "./types/buddyTypes";
import type { BuddyAccent, BuddyMood, BuddyVariant } from "./BuddyModel";

const BuddyScene = lazy(() => import("./BuddyScene").then((module) => ({ default: module.BuddyScene })));

const DEFAULT_ROOM_ACTION = "pose";
const AUTO_REST_ACTION = "relax";
const ENTRANCE_ACTION = "catwalk";
const DEFAULT_ROOM_MOOD = "calm";
const AUTO_START_ENTRANCE = true;
const NON_LOCKING_ACTIONS = new Set(["idle", "relax", "thinking", "lookAround", "sleepy", "pose"]);
const AUTO_ACTION_DELAY_MIN = 15000;
const AUTO_ACTION_DELAY_MAX = 30000;
const EMPTY_PROGRESS: BuddyUnlockProgress = {};

type BuddyRoomBuddy = {
  accent: BuddyAccent;
  energy: number;
  emoji?: string;
  fallbackImage?: string;
  focus: number;
  gradient?: string;
  id: BuddyVariant | string;
  level: number;
  motivation: number;
  mood?: BuddyMood;
  name: string;
  nextLevelXp: number;
  skills: string[];
  type: string;
  xp: number;
};

type EquippedModel = {
  actions?: string[];
  id?: string;
  name?: string;
  vrmUrl?: string;
};

type BuddyTextCue = {
  actionIntent?: BuddyActionIntent;
  nonce: number | string;
  text?: string;
};

type ExternalAction = {
  action?: string;
  event?: BuddyReactionEvent;
  mood?: BuddyMood;
  nonce: number;
};

type PendingAction = {
  action: string;
  expression?: string;
  mood: BuddyMood;
  source?: string;
};

type BuddyRoomProps = {
  backgroundImage?: string;
  buddy: BuddyRoomBuddy;
  buddyTextCue?: BuddyTextCue | null;
  equippedModel?: EquippedModel | null;
  externalAction?: ExternalAction | null;
  onSceneReady?: (() => void) | null;
  onSceneStateChange?: ((sceneState: BuddySceneState) => void) | null;
  sceneControls?: React.ReactNode;
  showStatusPanel?: boolean;
  topOverlay?: React.ReactNode;
  userProgress?: BuddyUnlockProgress;
  vrmUrl?: string;
};

type BuddyRoomInteractiveSceneProps = {
  backgroundImage?: string;
  buddy: BuddyRoomBuddy;
  buddyTextCue?: BuddyTextCue | null;
  cameraOffsetLeft?: boolean;
  equippedModel?: EquippedModel | null;
  externalAction?: ExternalAction | null;
  onSceneReady?: (() => void) | null;
  onSceneStateChange?: ((sceneState: BuddySceneState) => void) | null;
  sceneClassName?: string;
  sceneControls?: React.ReactNode;
  sceneKey?: React.Key;
  showQuickActions?: boolean;
  topOverlay?: React.ReactNode;
  userProgress?: BuddyUnlockProgress;
  vrmUrl?: string;
};

function getRandomDelay(min: number, max: number): number {
  return min + Math.floor(Math.random() * (max - min));
}

export function BuddyRoomInteractiveScene({
  backgroundImage = "",
  buddy,
  buddyTextCue = null,
  cameraOffsetLeft = false,
  equippedModel,
  externalAction = null,
  onSceneReady = null,
  onSceneStateChange = null,
  sceneClassName = "",
  sceneControls = null,
  sceneKey,
  showQuickActions = true,
  topOverlay = null,
  userProgress = EMPTY_PROGRESS,
  vrmUrl = "/vrm-models/vita.vrm",
}: BuddyRoomInteractiveSceneProps) {
  const { t } = useTranslation();
  const isBuddy3DActive = Boolean(equippedModel);
  const activeModelId = equippedModel?.id ?? buddy.id;
  const activeVrmUrl = resolveCanonicalVRMUrl(equippedModel?.vrmUrl ?? vrmUrl, equippedModel?.id);
  const hasEntranceAction = !equippedModel?.actions?.length || equippedModel.actions.includes(ENTRANCE_ACTION);
  const previousSelectionRef = useRef<string | null>(null);
  const actionLockRef = useRef(false);
  const didAutoActionRef = useRef(false);
  const entrancePendingRef = useRef(false);
  const pendingActionRef = useRef<PendingAction | null>(null);
  const autoActionTimeoutRef = useRef<number | null>(null);
  const activeActionSourceRef = useRef("user");
  const lastUserInteractionAtRef = useRef(Date.now());
  const selectionResetRef = useRef<string | null>(null);
  const touchCooldownRef = useRef(0);
  const touchHistoryRef = useRef<number[]>([]);
  const privateTouchHistoryRef = useRef<number[]>([]);
  const expressionTimeoutRef = useRef<number | null>(null);
  const textActionTimeoutRef = useRef<number | null>(null);
  const [actionNonce, setActionNonce] = useState(0);
  const [entranceSequenceId, setEntranceSequenceId] = useState(0);
  const [mood, setMood] = useState(buddy.mood ?? "idle");
  const [currentAction, setCurrentAction] = useState(DEFAULT_ROOM_ACTION);
  const [isModelReady, setIsModelReady] = useState(false);
  const [isActionLocked, setIsActionLocked] = useState(false);
  const [currentExpression, setCurrentExpression] = useState<BuddyExpression>("neutral");
  const [quickActionSlots, setQuickActionSlots] = useState(() => getBuddyQuickActionSlots());
  const [autoActionEnabled, setAutoActionEnabled] = useState(() => getBuddyAutoActionsEnabled());
  const [unlockToastActionId, setUnlockToastActionId] = useState<string | null>(null);
  const unlockProgress = useMemo<BuddyUnlockProgress>(() => ({
    ...userProgress,
    ownedModelIds: [...new Set([...(userProgress.ownedModelIds ?? []), activeModelId])],
  }), [activeModelId, userProgress]);
  const [{ unlockedActions }, setUnlockState] = useState(() => syncUnlockedBuddyActions(unlockProgress));
  const availableAnimationClips = equippedModel?.actions ?? [];
  const reactionOptions = useMemo(() => ({
    availableAnimationClips,
    currentContext: { isSpeaking: false, isBusy: actionLockRef.current },
    currentModelId: activeModelId,
    userUnlockedActions: unlockedActions,
  }), [activeModelId, availableAnimationClips, unlockedActions]);
  const { triggerBuddyReaction } = useBuddyReaction(reactionOptions);

  const sceneFallback = (
    <div
      className="overflow-hidden rounded-[1.75rem] border border-border/70 bg-[radial-gradient(circle_at_top,rgba(248,250,252,0.96),rgba(241,245,249,0.88)_44%,rgba(255,255,255,0.98)_100%)]"
      style={backgroundImage ? { backgroundImage: `linear-gradient(rgba(15,23,42,0.18), rgba(15,23,42,0.32)), url(${backgroundImage})`, backgroundPosition: "center", backgroundSize: "cover" } : undefined}
    >
      <div className="grid min-h-[540px] place-items-center p-6">
        <div className="rounded-[1.5rem] border border-border/70 bg-card/85 px-5 py-4 text-center shadow-soft backdrop-blur">
          <p className="text-xs font-black uppercase tracking-[0.14em] text-muted-foreground">Buddy 3D</p>
          <p className="mt-2 text-sm font-semibold text-foreground">{t("buddy.room.loadingScene")}</p>
        </div>
      </div>
    </div>
  );

  useEffect(() => {
    const nextSelection = `${buddy.id}::${activeModelId}::${activeVrmUrl}`;

    if (previousSelectionRef.current === nextSelection) {
      return;
    }

    previousSelectionRef.current = nextSelection;
  }, [activeModelId, activeVrmUrl, buddy.id]);

  useEffect(() => {
    const next = syncUnlockedBuddyActions(unlockProgress);
    setUnlockState(next);
    const noteworthyUnlock = next.newlyUnlocked.find((id) => BUDDY_ACTION_BY_ID.get(id)?.unlockType !== "default");
    if (noteworthyUnlock) setUnlockToastActionId(noteworthyUnlock);
  }, [unlockProgress]);

  useEffect(() => {
    if (!unlockToastActionId) return undefined;
    const timeoutId = window.setTimeout(() => setUnlockToastActionId(null), 4200);
    return () => window.clearTimeout(timeoutId);
  }, [unlockToastActionId]);

  useEffect(() => {
    const valid = quickActionSlots.filter((id) => {
      const definition = BUDDY_ACTION_BY_ID.get(id);
      return definition && unlockedActions.includes(id) && (definition.compatibleModels === "all" || definition.compatibleModels.includes(activeModelId)) && (!availableAnimationClips.length || availableAnimationClips.includes(definition.animationClip));
    });
    const replacements = [...unlockedActions, "pose", "thinking", "wave", "sad"].filter((id) => {
      const definition = BUDDY_ACTION_BY_ID.get(id);
      return definition?.isManualSelectable && !valid.includes(id) && (definition.compatibleModels === "all" || definition.compatibleModels.includes(activeModelId)) && (!availableAnimationClips.length || availableAnimationClips.includes(definition.animationClip));
    });
    const next = [...valid, ...replacements].slice(0, 4);
    if (next.length === 4 && next.join("|") !== quickActionSlots.join("|")) {
      setQuickActionSlots(next);
      saveBuddyQuickActionSlots(next);
    }
  }, [activeModelId, availableAnimationClips, quickActionSlots, unlockedActions]);

  const setBuddyExpression = (expression: BuddyExpression | string = "neutral", durationMs = 1200) => {
    if (expressionTimeoutRef.current) window.clearTimeout(expressionTimeoutRef.current);
    setCurrentExpression(expression as BuddyExpression);
    if (expression !== "neutral") expressionTimeoutRef.current = window.setTimeout(() => setCurrentExpression("neutral"), durationMs);
  };

  const setActionLock = (locked: boolean) => {
    actionLockRef.current = locked;
    setIsActionLocked(locked);
  };

  const canShowExpression = (source = "user") => source === "user" || source === "touch";

  const getActionPriority = (source = "user") => {
    if (source === "user" || source === "touch" || source === "external") return 3;
    if (source === "text") return 2;
    return 1;
  };

  const isActionSourceAllowed = (source = "user") => {
    if (autoActionEnabled) {
      return true;
    }

    return source === "user" || source === "touch" || source === "manual-rest";
  };

  const queuePendingAction = (nextAction: PendingAction | null) => {
    if (!nextAction?.action) return;
    if (!isActionSourceAllowed(nextAction.source)) return;
    const queued = pendingActionRef.current;
    if (!queued) {
      pendingActionRef.current = nextAction;
      return;
    }
    const nextPriority = getActionPriority(nextAction.source);
    const queuedPriority = getActionPriority(queued.source);
    if (nextPriority >= queuedPriority) {
      pendingActionRef.current = nextAction;
    }
  };

  useEffect(() => () => {
    if (expressionTimeoutRef.current) window.clearTimeout(expressionTimeoutRef.current);
    if (textActionTimeoutRef.current) window.clearTimeout(textActionTimeoutRef.current);
  }, []);

  const clearAutoActionTimeout = () => {
    if (autoActionTimeoutRef.current) {
      window.clearTimeout(autoActionTimeoutRef.current);
      autoActionTimeoutRef.current = null;
    }
  };

  const markUserInteraction = () => {
    lastUserInteractionAtRef.current = Date.now();
    clearAutoActionTimeout();
  };

  useEffect(() => {
    const nextSelection = `${buddy.id}::${activeModelId}::${activeVrmUrl}::${isBuddy3DActive ? "3d" : "2d"}`;

    if (selectionResetRef.current === nextSelection) {
      return;
    }

    selectionResetRef.current = nextSelection;
    setActionLock(false);
    didAutoActionRef.current = false;
    entrancePendingRef.current = false;
    pendingActionRef.current = null;
    activeActionSourceRef.current = "user";
    lastUserInteractionAtRef.current = Date.now();
    clearAutoActionTimeout();
    setIsModelReady(false);
    setActionNonce(0);
    setEntranceSequenceId(0);
    setMood(buddy.mood ?? "idle");
    setCurrentAction(DEFAULT_ROOM_ACTION);
    touchCooldownRef.current = 0;
    touchHistoryRef.current = [];
    privateTouchHistoryRef.current = [];
  }, [activeModelId, activeVrmUrl, buddy.id, buddy.mood, isBuddy3DActive]);

  useEffect(() => {
    if (!isBuddy3DActive || !isModelReady || didAutoActionRef.current) {
      return;
    }

    didAutoActionRef.current = true;

    if (!AUTO_START_ENTRANCE || !hasEntranceAction) {
      setActionLock(false);
      entrancePendingRef.current = false;
      setMood(DEFAULT_ROOM_MOOD);
      setCurrentAction(DEFAULT_ROOM_ACTION);
      return;
    }

    entrancePendingRef.current = true;
    setActionLock(true);
    setActionNonce((value) => value + 1);
    setEntranceSequenceId((value) => value + 1);
    setMood("levelUp");
    setCurrentAction(ENTRANCE_ACTION);
  }, [hasEntranceAction, isBuddy3DActive, isModelReady]);

  useEffect(() => {
    if (!externalAction?.nonce || !externalAction.action || !isBuddy3DActive) {
      return;
    }

    if (!autoActionEnabled) {
      return;
    }

    const requestedAction = [...BUDDY_ACTION_BY_ID.values()].find((item) => item.animationClip === externalAction.action)?.id;
    const resolved = triggerBuddyReaction(externalAction.event ?? "NEW_ACTION_UNLOCKED", { requestedActionId: requestedAction });
    const nextMood = externalAction.mood ?? DEFAULT_ROOM_MOOD;
    markUserInteraction();

    if (resolved.actionId === "idle") return;

    if (actionLockRef.current || !isModelReady) {
      queuePendingAction({ action: resolved.animationClip, expression: resolved.expression, mood: nextMood, source: "external" });
      return;
    }

    pendingActionRef.current = null;
    runAction(resolved.animationClip, nextMood, { shouldLock: true, source: "external" });
  }, [autoActionEnabled, externalAction, isBuddy3DActive, isModelReady, triggerBuddyReaction]);

  useEffect(() => {
    if (!isBuddy3DActive || !isModelReady) {
      return;
    }

    if (!buddyTextCue?.nonce) return;
    const resolved = triggerBuddyReaction("VOICE", { actionIntent: buddyTextCue.actionIntent, text: buddyTextCue.text });
    if (resolved.actionId === "idle") return;
    markUserInteraction();
    if (!autoActionEnabled) {
      return;
    }
    if (actionLockRef.current) {
      queuePendingAction({ action: resolved.animationClip, expression: resolved.expression, mood: "happy", source: "text" });
      return;
    }
    runAction(resolved.animationClip, resolved.expression === "thinking" ? "thinking" : "happy", { source: "text" });
    if (textActionTimeoutRef.current) window.clearTimeout(textActionTimeoutRef.current);
    textActionTimeoutRef.current = window.setTimeout(() => {
      if (activeActionSourceRef.current === "text") runAction(DEFAULT_ROOM_ACTION, DEFAULT_ROOM_MOOD, { shouldLock: false, source: "text-end" });
    }, 3200);
  }, [autoActionEnabled, buddyTextCue, isBuddy3DActive, isModelReady, triggerBuddyReaction]);

  const runAction = (nextAction: string, nextMood: BuddyMood, options: { shouldLock?: boolean; source?: string } = {}) => {
    const { shouldLock = !NON_LOCKING_ACTIONS.has(nextAction), source = "user" } = options;

    if (!isBuddy3DActive) {
      return;
    }

    if (equippedModel?.actions?.length && nextAction !== "talking" && !equippedModel.actions.includes(nextAction)) {
      return;
    }

    setActionLock(shouldLock);

    activeActionSourceRef.current = source;
    setActionNonce((value) => value + 1);
    if (nextAction === ENTRANCE_ACTION) {
      setEntranceSequenceId((value) => value + 1);
    }
    setCurrentAction(nextAction);
    setMood(nextMood);
  };

  const handleAction = (actionId: string) => {
    if (!isBuddy3DActive) {
      return;
    }
    if (actionLockRef.current || !isModelReady) {
      return;
    }
    const resolved = triggerBuddyReaction("MANUAL", { requestedActionId: actionId });
    if (resolved.actionId === "idle") return;
    const nextMood = resolved.expression === "happy" ? "happy" : resolved.expression === "thinking" ? "thinking" : DEFAULT_ROOM_MOOD;

    markUserInteraction();

    pendingActionRef.current = null;
    setBuddyExpression(resolved.expression);
    runAction(resolved.animationClip, nextMood);
  };

  const handleBuddyInteraction = (zone: BuddyInteractionZone) => {
    const now = Date.now();
    const recentTouches = touchHistoryRef.current.filter((timestamp) => now - timestamp <= 30000);
    const recentPrivateTouches = privateTouchHistoryRef.current.filter((timestamp) => now - timestamp <= 30000);
    touchHistoryRef.current = recentTouches;
    privateTouchHistoryRef.current = recentPrivateTouches;

    if (now - touchCooldownRef.current < 0) return;

    const touchReaction = resolveTouchReaction(zone, {
      now,
      previousTouchTimestamps: recentTouches,
      privateTouchTimestamps: recentPrivateTouches,
    });

    touchCooldownRef.current = now + touchReaction.cooldownMs;
    touchHistoryRef.current = [...recentTouches, now];
    if (zone === "private" || zone === "restricted" || zone === "sensitive") {
      privateTouchHistoryRef.current = [...recentPrivateTouches, now];
    }

    markUserInteraction();

    const candidateIds = [...touchReaction.actionCandidates, ...getTouchFallbackCandidates(touchReaction.fallbackGroup)];
    const resolved = candidateIds.reduce<ResolvedBuddyAction | null>((selected, actionId) => {
      if (selected && selected.actionId !== "idle") return selected;
      return triggerBuddyReaction("TOUCH", {
        ignoreUnlock: true,
        requestedActionId: actionId,
        zone,
      });
    }, null);

    setBuddyExpression(touchReaction.expression, Math.max(1200, touchReaction.cooldownMs));

    if (!resolved || resolved.actionId === "idle") return;

    const nextMood =
      touchReaction.expression === "happy"
        ? "happy"
        : touchReaction.expression === "angry"
          ? "focus"
          : touchReaction.expression === "surprised"
            ? "thinking"
            : DEFAULT_ROOM_MOOD;

    if (actionLockRef.current || !isModelReady) {
      queuePendingAction({
        action: resolved.animationClip,
        expression: touchReaction.expression,
        mood: nextMood,
        source: "touch",
      });
      return;
    }

    runAction(resolved.animationClip, nextMood, { source: "touch" });
  };

  const handleActionFinished = () => {
    if (entrancePendingRef.current && currentAction === ENTRANCE_ACTION) {
      entrancePendingRef.current = false;
      setActionLock(false);
      const pendingAction = pendingActionRef.current;
      pendingActionRef.current = null;

      if (pendingAction) {
        if (isActionSourceAllowed(pendingAction.source ?? "user")) {
          if (canShowExpression(pendingAction.source ?? "user")) {
            setBuddyExpression(pendingAction.expression);
          }
          runAction(pendingAction.action, pendingAction.mood, { source: pendingAction.source ?? "user" });
        }
        return;
      }

      runAction(DEFAULT_ROOM_ACTION, DEFAULT_ROOM_MOOD, { shouldLock: false, source: "user" });
      return;
    }

    setActionLock(false);
    const pendingAction = pendingActionRef.current;
    pendingActionRef.current = null;

    if (pendingAction) {
      if (isActionSourceAllowed(pendingAction.source ?? "user")) {
        if (canShowExpression(pendingAction.source ?? "user")) {
          setBuddyExpression(pendingAction.expression);
        }
        runAction(pendingAction.action, pendingAction.mood, { source: pendingAction.source ?? "user" });
      }
      return;
    }

    if (autoActionEnabled && activeActionSourceRef.current === "auto") {
      runAction(AUTO_REST_ACTION, DEFAULT_ROOM_MOOD, { shouldLock: false, source: "auto-rest" });
      return;
    }

    if (activeActionSourceRef.current === "auto-rest") {
      return;
    }

    setCurrentAction(DEFAULT_ROOM_ACTION);
    setMood(DEFAULT_ROOM_MOOD);
  };

  useEffect(() => {
    if (!autoActionEnabled || !isBuddy3DActive || !isModelReady || entrancePendingRef.current) {
      clearAutoActionTimeout();
      return undefined;
    }

    const idleCandidates = SAFE_IDLE_ACTIONS.filter((actionId) => {
      const definition = BUDDY_ACTION_BY_ID.get(actionId);
      return definition && unlockedActions.includes(actionId) && (!availableAnimationClips.length || availableAnimationClips.includes(definition.animationClip));
    });

    if (idleCandidates.length === 0 || actionLockRef.current) {
      clearAutoActionTimeout();
      return undefined;
    }

    clearAutoActionTimeout();

    const delay = getRandomDelay(AUTO_ACTION_DELAY_MIN, AUTO_ACTION_DELAY_MAX);

    autoActionTimeoutRef.current = window.setTimeout(() => {
      if (actionLockRef.current || entrancePendingRef.current) {
        return;
      }

      const idleElapsed = Date.now() - lastUserInteractionAtRef.current;

      if (idleElapsed < AUTO_ACTION_DELAY_MIN) {
        return;
      }

      const requestedActionId = idleCandidates[Math.floor(Math.random() * idleCandidates.length)];
      const resolved = triggerBuddyReaction("IDLE", { requestedActionId });
      if (resolved.actionId === "idle" || resolved.animationClip === currentAction) return;
      runAction(resolved.animationClip, DEFAULT_ROOM_MOOD, { shouldLock: false, source: "auto" });
    }, delay);

    return () => {
      clearAutoActionTimeout();
    };
  }, [autoActionEnabled, availableAnimationClips, currentAction, isBuddy3DActive, isModelReady, triggerBuddyReaction, unlockedActions]);

  useEffect(() => {
    if (autoActionEnabled || !isBuddy3DActive || !isModelReady || actionLockRef.current || entrancePendingRef.current) {
      return;
    }

    clearAutoActionTimeout();

    if (currentAction !== DEFAULT_ROOM_ACTION) {
      setBuddyExpression("neutral", 0);
      runAction(DEFAULT_ROOM_ACTION, DEFAULT_ROOM_MOOD, { shouldLock: false, source: "manual-rest" });
    }
  }, [autoActionEnabled, currentAction, isBuddy3DActive, isModelReady]);

  return (
    <>
      {isBuddy3DActive ? (
        <Suspense fallback={sceneFallback}>
          <BuddyScene
            actionNonce={actionNonce}
            autoEnterOnMount={AUTO_START_ENTRANCE && hasEntranceAction}
            backgroundImage={backgroundImage}
            buddy={buddy}
            cameraOffsetLeft={cameraOffsetLeft}
            className={sceneClassName}
            currentAction={currentAction}
            currentExpression={currentExpression}
            entranceSequenceId={entranceSequenceId}
            equippedModel={equippedModel}
            key={sceneKey ?? activeModelId}
            modelId={activeModelId}
            onActionFinished={handleActionFinished}
            onBuddyInteraction={handleBuddyInteraction}
            onReady={() => {
              setIsModelReady(true);
              onSceneReady?.();
            }}
            onStateChange={(nextSceneState) => {
              onSceneStateChange?.(nextSceneState);
            }}
            sceneControls={sceneControls}
            topOverlay={topOverlay}
            vrmUrl={activeVrmUrl}
          />
        </Suspense>
      ) : (
        <div
          className="overflow-hidden rounded-[1.75rem] border border-border/70 bg-[radial-gradient(circle_at_top,rgba(248,250,252,0.96),rgba(241,245,249,0.88)_44%,rgba(255,255,255,0.98)_100%)]"
          style={backgroundImage ? { backgroundImage: `linear-gradient(rgba(15,23,42,0.18), rgba(15,23,42,0.32)), url(${backgroundImage})`, backgroundPosition: "center", backgroundSize: "cover" } : undefined}
        >
          <Buddy3DStage
            accent={buddy.accent}
            className="min-h-[540px]"
            fallbackEmoji={buddy.emoji}
            fallbackImage={buddy.fallbackImage}
            gradient={buddy.gradient}
            mood={buddy.mood}
            selected
            stageVariant="room"
            variant={buddy.id as BuddyVariant}
          />
        </div>
      )}

      {isBuddy3DActive && showQuickActions ? (
        <BuddyQuickActions
          actionLocked={isActionLocked}
          availableAnimationClips={availableAnimationClips}
          autoActionEnabled={autoActionEnabled}
          currentAction={currentAction}
          currentModelId={activeModelId}
          onActionSelect={handleAction}
          onSlotsChange={(slots) => {
            setQuickActionSlots(slots);
            saveBuddyQuickActionSlots(slots);
          }}
          onToggleAutoAction={() => {
            const nextEnabled = !autoActionEnabled;
            setAutoActionEnabled(nextEnabled);
            saveBuddyAutoActionsEnabled(nextEnabled);
            markUserInteraction();
            pendingActionRef.current = null;

            if (!nextEnabled) {
              setBuddyExpression("neutral", 0);
              if (!actionLockRef.current && isModelReady && currentAction !== DEFAULT_ROOM_ACTION) {
                runAction(DEFAULT_ROOM_ACTION, DEFAULT_ROOM_MOOD, { shouldLock: false, source: "manual-rest" });
              }
            }
          }}
          progress={unlockProgress}
          quickActionSlots={quickActionSlots}
          unlockedActionIds={unlockedActions}
        />
      ) : null}

      {unlockToastActionId ? (
        <div className="fixed bottom-5 right-5 z-[170] max-w-sm rounded-lg border border-emerald-300/50 bg-card px-4 py-3 text-sm font-bold text-foreground shadow-xl" role="status">
          {t("buddy.actions.unlockedToast", { action: t(BUDDY_ACTION_BY_ID.get(unlockToastActionId)?.labelKey ?? "buddy.actions.names.pose") })}
        </div>
      ) : null}
    </>
  );
}

export function BuddyRoom({
  backgroundImage = "",
  buddy,
  buddyTextCue = null,
  equippedModel,
  externalAction = null,
  onSceneReady = null,
  onSceneStateChange = null,
  sceneControls = null,
  showStatusPanel = true,
  topOverlay = null,
  userProgress = EMPTY_PROGRESS,
  vrmUrl = "/vrm-models/vita.vrm",
}: BuddyRoomProps) {
  const activeModelId = equippedModel?.id ?? buddy.id;
  const displayName = equippedModel?.name ?? buddy.name;
  const [mood, setMood] = useState(buddy.mood ?? "idle");

  return (
    <section className={`mx-auto grid w-full max-w-screen-2xl gap-6 ${showStatusPanel ? "xl:grid-cols-[minmax(0,1fr)_390px]" : ""}`}>
      <div className="min-w-0 space-y-5">
        <section className="overflow-hidden rounded-[2rem] border border-border/80 bg-card/72 p-4 text-card-foreground shadow-[0_28px_90px_rgba(15,23,42,0.12)] backdrop-blur md:p-6">
          <BuddyRoomInteractiveScene
            backgroundImage={backgroundImage}
            buddy={buddy}
            buddyTextCue={buddyTextCue}
            equippedModel={equippedModel}
            externalAction={externalAction}
            onSceneReady={onSceneReady}
            onSceneStateChange={onSceneStateChange}
            sceneControls={sceneControls}
            sceneKey={activeModelId}
            topOverlay={topOverlay}
            userProgress={userProgress}
            vrmUrl={vrmUrl}
          />
        </section>
      </div>

      {showStatusPanel ? <BuddyStatusPanel buddy={buddy} displayName={displayName} mood={mood} /> : null}
    </section>
  );
}
