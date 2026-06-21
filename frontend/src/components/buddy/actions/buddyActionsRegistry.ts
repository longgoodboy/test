export type BuddyActionCategory = "social" | "emotion" | "study" | "fun" | "special" | "idle";
export type BuddyActionScope = "global" | "model_specific";
export type BuddyActionUnlockType = "default" | "level" | "streak" | "quest" | "coin" | "achievement" | "model";

export type BuddyActionDefinition = {
  id: string;
  labelKey: string;
  icon: string;
  category: BuddyActionCategory;
  scope: BuddyActionScope;
  unlockType: BuddyActionUnlockType;
  requiredLevel?: number;
  requiredStreak?: number;
  requiredQuestId?: string;
  requiredCoins?: number;
  requiredAchievementId?: string;
  requiredModelId?: string;
  compatibleModels: "all" | string[];
  animationClip: string;
  expression?: string;
  fallbackAction?: string;
  priority: number;
  cooldownMs: number;
  isManualSelectable: boolean;
  isVoiceSelectable: boolean;
  isTouchSelectable: boolean;
};

const action = (
  definition: Omit<BuddyActionDefinition, "priority" | "cooldownMs" | "isManualSelectable" | "isVoiceSelectable" | "isTouchSelectable"> &
    Partial<Pick<BuddyActionDefinition, "priority" | "cooldownMs" | "isManualSelectable" | "isVoiceSelectable" | "isTouchSelectable">>,
): BuddyActionDefinition => ({
  priority: 10,
  cooldownMs: 900,
  isManualSelectable: true,
  isVoiceSelectable: true,
  isTouchSelectable: true,
  ...definition,
});

export const BUDDY_ACTIONS_REGISTRY: BuddyActionDefinition[] = [
  action({ id: "idle", labelKey: "buddy.actions.names.idle", icon: "circle", category: "idle", scope: "global", unlockType: "default", compatibleModels: "all", animationClip: "idle", isManualSelectable: false, isVoiceSelectable: false, isTouchSelectable: false }),
  action({ id: "wave", labelKey: "buddy.actions.names.wave", icon: "hand", category: "social", scope: "global", unlockType: "default", compatibleModels: "all", animationClip: "greeting", expression: "happy", fallbackAction: "pose" }),
  action({ id: "thinking", labelKey: "buddy.actions.names.thinking", icon: "brain", category: "study", scope: "global", unlockType: "default", compatibleModels: "all", animationClip: "thinking", expression: "thinking", fallbackAction: "pose" }),
  action({ id: "pose", labelKey: "buddy.actions.names.pose", icon: "badge", category: "fun", scope: "global", unlockType: "default", compatibleModels: "all", animationClip: "pose", expression: "happy", fallbackAction: "idle" }),
  action({ id: "relax", labelKey: "buddy.actions.names.relax", icon: "waves", category: "study", scope: "global", unlockType: "default", compatibleModels: "all", animationClip: "relax", expression: "neutral", fallbackAction: "idle" }),
  action({ id: "lookAround", labelKey: "buddy.actions.names.lookAround", icon: "search", category: "idle", scope: "global", unlockType: "default", compatibleModels: "all", animationClip: "lookAround", expression: "thinking", fallbackAction: "pose", isManualSelectable: false }),
  action({ id: "sad", labelKey: "buddy.actions.names.sad", icon: "cloud", category: "emotion", scope: "global", unlockType: "default", compatibleModels: "all", animationClip: "sad", expression: "sad", fallbackAction: "pose" }),
  action({ id: "sleepy", labelKey: "buddy.actions.names.sleepy", icon: "moon", category: "emotion", scope: "global", unlockType: "default", compatibleModels: "all", animationClip: "sleepy", expression: "sleepy", fallbackAction: "relax" }),
  action({ id: "goodbye", labelKey: "buddy.actions.names.goodbye", icon: "hand", category: "social", scope: "global", unlockType: "default", compatibleModels: "all", animationClip: "goodbye", expression: "happy", fallbackAction: "wave" }),
  action({ id: "clap", labelKey: "buddy.actions.names.clap", icon: "sparkles", category: "social", scope: "global", unlockType: "quest", requiredQuestId: "first_quiz", compatibleModels: "all", animationClip: "clapping", expression: "happy", fallbackAction: "wave", priority: 30 }),
  action({ id: "celebrate", labelKey: "buddy.actions.names.celebrate", icon: "party", category: "fun", scope: "global", unlockType: "level", requiredLevel: 3, compatibleModels: "all", animationClip: "jump", expression: "happy", fallbackAction: "clap", priority: 35 }),
  action({ id: "surprised", labelKey: "buddy.actions.names.surprised", icon: "sparkles", category: "emotion", scope: "global", unlockType: "level", requiredLevel: 2, compatibleModels: "all", animationClip: "surprised", expression: "surprised", fallbackAction: "wave" }),
  action({ id: "shy", labelKey: "buddy.actions.names.shy", icon: "heart", category: "emotion", scope: "global", unlockType: "streak", requiredStreak: 3, compatibleModels: "all", animationClip: "blush", expression: "shy", fallbackAction: "pose" }),
  action({ id: "peace", labelKey: "buddy.actions.names.peace", icon: "hand", category: "social", scope: "global", unlockType: "level", requiredLevel: 4, compatibleModels: "all", animationClip: "peace", expression: "happy", fallbackAction: "wave" }),
  action({ id: "photoPose", labelKey: "buddy.actions.names.photoPose", icon: "camera", category: "fun", scope: "global", unlockType: "streak", requiredStreak: 7, compatibleModels: "all", animationClip: "shoot", expression: "happy", fallbackAction: "pose" }),
  action({ id: "spin", labelKey: "buddy.actions.names.spin", icon: "rotate", category: "fun", scope: "global", unlockType: "quest", requiredQuestId: "ten_quizzes", compatibleModels: "all", animationClip: "spin", expression: "happy", fallbackAction: "celebrate" }),
  action({ id: "catwalk", labelKey: "buddy.actions.names.catwalk", icon: "footprints", category: "fun", scope: "global", unlockType: "level", requiredLevel: 5, compatibleModels: "all", animationClip: "catwalk", expression: "happy", fallbackAction: "pose" }),
  action({ id: "angrySoft", labelKey: "buddy.actions.names.angrySoft", icon: "frown", category: "emotion", scope: "global", unlockType: "level", requiredLevel: 6, compatibleModels: "all", animationClip: "angry", expression: "angry", fallbackAction: "thinking", priority: 15 }),
  action({ id: "exercise", labelKey: "buddy.actions.names.exercise", icon: "dumbbell", category: "fun", scope: "global", unlockType: "level", requiredLevel: 4, compatibleModels: "all", animationClip: "squat", expression: "happy", fallbackAction: "pose" }),
  action({ id: "narutoRasengan", labelKey: "buddy.actions.names.narutoRasengan", icon: "sparkles", category: "special", scope: "model_specific", unlockType: "model", requiredModelId: "naruto-vrm", compatibleModels: ["naruto-vrm"], animationClip: "rasengan", expression: "focus", fallbackAction: "pose", priority: 40 }),
];

export const BUDDY_ACTION_BY_ID = new Map(BUDDY_ACTIONS_REGISTRY.map((item) => [item.id, item]));
export const DEFAULT_QUICK_ACTION_SLOTS = ["wave", "thinking", "pose", "sad"];
export const SAFE_IDLE_ACTIONS = ["lookAround", "relax", "pose", "shy"];

