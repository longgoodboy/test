import { BUDDY_ACTION_BY_ID, SAFE_IDLE_ACTIONS, type BuddyActionDefinition } from "./buddyActionsRegistry";

export type BuddyActionIntent = "praise" | "encourage" | "thinking" | "celebrate" | "sad" | "sleepy" | "surprised" | "wave" | "goodbye" | "focus" | "relax" | "confused" | "angry_soft" | "shy";
export type BuddyReactionEvent = "VOICE" | "QUIZ_STARTED" | "QUIZ_CORRECT" | "QUIZ_WRONG" | "QUIZ_COMPLETED" | "QUIZ_FAILED" | "MINI_QUIZ_STARTED" | "MINI_QUIZ_COMPLETED" | "MINI_QUIZ_FAST_COMPLETED" | "POMODORO_STARTED" | "POMODORO_BREAK_STARTED" | "POMODORO_BREAK_ENDED" | "POMODORO_COMPLETED" | "LOW_ENERGY" | "LOW_FOCUS" | "LOW_JOY" | "LEVEL_UP" | "STREAK_MILESTONE" | "API_ERROR" | "EMPTY_STATE" | "NEW_ACTION_UNLOCKED" | "TOUCH" | "MANUAL" | "IDLE";
export type BuddyInteractionZone =
  | "head"
  | "face"
  | "left_hand"
  | "right_hand"
  | "hand"
  | "body"
  | "upper_body"
  | "shoulder"
  | "feet"
  | "private"
  | "restricted"
  | "sensitive";

export type BuddyActionContext = {
  isSpeaking?: boolean;
  isBusy?: boolean;
  currentPriority?: number;
};

export type ResolveBuddyActionInput = {
  actionIntent?: BuddyActionIntent;
  requestedActionId?: string;
  event?: BuddyReactionEvent;
  text?: string;
  zone?: BuddyInteractionZone;
  currentModelId?: string;
  availableAnimationClips?: string[];
  userUnlockedActions: string[];
  currentContext?: BuddyActionContext;
  ignoreUnlock?: boolean;
};

export type ResolvedBuddyAction = {
  actionId: string;
  animationClip: string;
  expression?: string;
  priority: number;
  reason: string;
};

const INTENT_ACTIONS: Record<BuddyActionIntent, string[]> = {
  praise: ["clap", "celebrate", "wave"], encourage: ["wave", "thinking"], thinking: ["thinking"], celebrate: ["celebrate", "clap"],
  sad: ["sad", "wave"], sleepy: ["sleepy", "relax"], surprised: ["surprised", "wave"], wave: ["wave"], goodbye: ["goodbye", "wave"],
  focus: ["thinking", "pose"], relax: ["relax"], confused: ["thinking"], angry_soft: ["angrySoft", "thinking"], shy: ["shy", "pose"],
};

const EVENT_INTENTS: Partial<Record<BuddyReactionEvent, BuddyActionIntent>> = {
  QUIZ_STARTED: "focus", QUIZ_CORRECT: "praise", QUIZ_WRONG: "encourage", QUIZ_COMPLETED: "celebrate", QUIZ_FAILED: "encourage",
  MINI_QUIZ_STARTED: "thinking", MINI_QUIZ_COMPLETED: "celebrate", MINI_QUIZ_FAST_COMPLETED: "surprised",
  POMODORO_STARTED: "focus", POMODORO_BREAK_STARTED: "relax", POMODORO_BREAK_ENDED: "goodbye", POMODORO_COMPLETED: "celebrate",
  LOW_ENERGY: "sleepy", LOW_FOCUS: "thinking", LOW_JOY: "sad", LEVEL_UP: "celebrate", STREAK_MILESTONE: "praise",
  API_ERROR: "sad", EMPTY_STATE: "thinking", NEW_ACTION_UNLOCKED: "surprised",
};

const ZONE_INTENTS: Record<BuddyInteractionZone, BuddyActionIntent> = {
  body: "shy",
  face: "shy",
  feet: "surprised",
  hand: "wave",
  head: "shy",
  left_hand: "wave",
  private: "surprised",
  restricted: "surprised",
  right_hand: "wave",
  sensitive: "surprised",
  shoulder: "shy",
  upper_body: "shy",
};

export function analyzeBuddyText(text = ""): BuddyActionIntent {
  const normalized = text.toLocaleLowerCase("vi-VN").normalize("NFC");
  if (/(giỏi|đúng|tuyệt|xuất sắc|great|correct|excellent|well done)/i.test(normalized)) return "praise";
  if (/(chúc mừng|lên cấp|phần thưởng|congrat|level up|reward)/i.test(normalized)) return "celebrate";
  if (/(sai|thử lại|không sao|try again|incorrect|no worries)/i.test(normalized)) return "encourage";
  if (/(mệt|nghỉ|buồn ngủ|tired|sleep|rest)/i.test(normalized)) return "sleepy";
  if (/(bắt đầu|tập trung|pomodoro|start|focus)/i.test(normalized)) return "focus";
  if (/(tạm biệt|goodbye|see you)/i.test(normalized)) return "goodbye";
  if (/(ngạc nhiên|wow|surpris)/i.test(normalized)) return "surprised";
  if (/(buồn|sad|sorry)/i.test(normalized)) return "sad";
  return "encourage";
}

function isCompatible(action: BuddyActionDefinition, modelId?: string) {
  return action.compatibleModels === "all" || Boolean(modelId && action.compatibleModels.includes(modelId));
}

function isAvailable(action: BuddyActionDefinition, input: ResolveBuddyActionInput) {
  const unlocked = input.ignoreUnlock || input.userUnlockedActions.includes(action.id);
  const clipAvailable = !input.availableAnimationClips?.length || input.availableAnimationClips.includes(action.animationClip);
  return unlocked && isCompatible(action, input.currentModelId) && clipAvailable;
}

function resolveFirst(actionIds: string[], input: ResolveBuddyActionInput): BuddyActionDefinition | null {
  const visited = new Set<string>();
  const queue = [...actionIds];
  while (queue.length) {
    const id = queue.shift();
    if (!id || visited.has(id)) continue;
    visited.add(id);
    const definition = BUDDY_ACTION_BY_ID.get(id);
    if (!definition) continue;
    if (isAvailable(definition, input)) return definition;
    if (definition.fallbackAction) queue.push(definition.fallbackAction);
  }
  return null;
}

export function resolveBuddyAction(input: ResolveBuddyActionInput): ResolvedBuddyAction {
  if (input.currentContext?.isSpeaking && input.event !== "VOICE") {
    return { actionId: "idle", animationClip: "idle", expression: input.event === "TOUCH" ? "surprised" : undefined, priority: 0, reason: "speaking_locked" };
  }

  let candidates: string[] = [];
  if (input.requestedActionId) candidates = [input.requestedActionId];
  else if (input.event === "TOUCH" && input.zone) candidates = INTENT_ACTIONS[ZONE_INTENTS[input.zone]];
  else if (input.event === "IDLE") candidates = SAFE_IDLE_ACTIONS;
  else {
    const intent = input.actionIntent ?? (input.event && EVENT_INTENTS[input.event]) ?? analyzeBuddyText(input.text);
    candidates = INTENT_ACTIONS[intent];
  }

  const resolved = resolveFirst(candidates, input) ?? resolveFirst(["pose", "idle"], input) ?? BUDDY_ACTION_BY_ID.get("idle")!;
  return { actionId: resolved.id, animationClip: resolved.animationClip, expression: resolved.expression, priority: resolved.priority, reason: input.event ?? input.actionIntent ?? "text_fallback" };
}
