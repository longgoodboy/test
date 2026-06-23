export type BuddyTouchZone =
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

export type BuddyTouchExpression = "happy" | "sad" | "surprised" | "angry" | "relaxed";
export type BuddyTouchFallbackGroup = "friendly" | "surprised" | "relaxed" | "angry" | "private";

export type ResolveTouchReactionContext = {
  now?: number;
  previousTouchTimestamps?: number[];
  privateTouchTimestamps?: number[];
};

export type ResolvedTouchReaction = {
  actionCandidates: string[];
  cooldownMs: number;
  expression: BuddyTouchExpression;
  fallbackGroup: BuddyTouchFallbackGroup;
  severity: "gentle" | "warning" | "strict";
};

const RAPID_TOUCH_WINDOW_MS = 1200;
const PRIVATE_TOUCH_WINDOW_MS = 30000;

function countRecent(timestamps: number[], now: number, windowMs: number) {
  return timestamps.filter((timestamp) => now - timestamp <= windowMs).length;
}

export function resolveTouchReaction(
  rawZone: string,
  context: ResolveTouchReactionContext = {},
): ResolvedTouchReaction {
  const now = context.now ?? Date.now();
  const previousTouchTimestamps = context.previousTouchTimestamps ?? [];
  const privateTouchTimestamps = context.privateTouchTimestamps ?? [];
  const recentTouchCount = countRecent(previousTouchTimestamps, now, RAPID_TOUCH_WINDOW_MS);
  const recentPrivateTouchCount = countRecent(privateTouchTimestamps, now, PRIVATE_TOUCH_WINDOW_MS);

  if (recentTouchCount >= 5) {
    return {
      actionCandidates: ["angrySoft", "lookAround", "sad"],
      cooldownMs: 2200,
      expression: "angry",
      fallbackGroup: "angry",
      severity: "warning",
    };
  }

  const zone = normalizeTouchZone(rawZone);

  if (zone === "private") {
    if (recentPrivateTouchCount <= 0) {
      return {
        actionCandidates: ["angrySoft", "shy", "lookAround"],
        cooldownMs: 1800,
        expression: "angry",
        fallbackGroup: "private",
        severity: "gentle",
      };
    }

    if (recentPrivateTouchCount === 1) {
      return {
        actionCandidates: ["angrySoft", "sad", "lookAround"],
        cooldownMs: 3200,
        expression: "angry",
        fallbackGroup: "private",
        severity: "warning",
      };
    }

    return {
      actionCandidates: ["angrySoft", "goodbye", "sad", "lookAround"],
      cooldownMs: 5000,
      expression: "angry",
      fallbackGroup: "private",
      severity: "strict",
    };
  }

  switch (zone) {
    case "head":
      return {
        actionCandidates: ["shy", "wave", "lookAround"],
        cooldownMs: 1000,
        expression: "happy",
        fallbackGroup: "friendly",
        severity: "gentle",
      };
    case "face":
      return {
        actionCandidates: ["surprised", "shy", "lookAround"],
        cooldownMs: 1100,
        expression: "surprised",
        fallbackGroup: "surprised",
        severity: "gentle",
      };
    case "hand":
      return {
        actionCandidates: ["wave", "clap", "peace"],
        cooldownMs: 1000,
        expression: "happy",
        fallbackGroup: "friendly",
        severity: "gentle",
      };
    case "body":
      return {
        actionCandidates: ["relax", "pose", "thinking"],
        cooldownMs: 1000,
        expression: "relaxed",
        fallbackGroup: "relaxed",
        severity: "gentle",
      };
    case "feet":
      return {
        actionCandidates: ["celebrate", "exercise", "lookAround"],
        cooldownMs: 1300,
        expression: "happy",
        fallbackGroup: "friendly",
        severity: "gentle",
      };
    default:
      return {
        actionCandidates: ["lookAround", "relax", "pose"],
        cooldownMs: 1000,
        expression: "relaxed",
        fallbackGroup: "relaxed",
        severity: "gentle",
      };
  }
}

export function getTouchFallbackCandidates(group: BuddyTouchFallbackGroup) {
  switch (group) {
    case "friendly":
      return ["wave", "lookAround", "relax"];
    case "surprised":
      return ["surprised", "lookAround"];
    case "relaxed":
      return ["relax", "thinking", "lookAround"];
    case "angry":
      return ["angrySoft", "sad", "lookAround"];
    case "private":
      return ["shy", "angrySoft", "sad", "goodbye", "lookAround"];
    default:
      return ["lookAround"];
  }
}

function normalizeTouchZone(rawZone: string): BuddyTouchZone {
  if (rawZone === "left_hand" || rawZone === "right_hand" || rawZone === "hand") {
    return "hand";
  }

  if (rawZone === "upper_body" || rawZone === "shoulder" || rawZone === "body") {
    return "body";
  }

  if (rawZone === "restricted" || rawZone === "sensitive" || rawZone === "private") {
    return "private";
  }

  if (rawZone === "head" || rawZone === "face" || rawZone === "feet") {
    return rawZone;
  }

  return "body";
}
