import { AnimatePresence, motion } from "framer-motion";
import {
  BadgeCheck,
  BookOpenCheck,
  Flame,
  GripHorizontal,
  Laugh,
  Palette,
  RotateCw,
  Sparkles,
  Stars,
  Trophy,
  X,
  Zap,
  Expand,
  Shrink,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { CollapsibleDetails } from "../components/CollapsibleDetails";
import { BuddyBreakModePanel } from "../components/buddy/BuddyBreakModePanel";
import { BuddyNewsfeedPanel } from "../components/buddy/BuddyNewsfeedPanel";
import { Buddy3DStage } from "../components/buddy/Buddy3DStage";
import { clearPendingBuddyReward, readPendingBuddyReward } from "../components/buddy/buddyRewardBridge";
import {
  getQuizPomodoroSessionUserKey,
  getQuizPomodoroSecondsLeft,
  QUIZ_POMODORO_SESSION_UPDATED_EVENT,
  patchActiveQuizPomodoroSession,
  readActiveQuizPomodoroSession,
} from "../components/buddy/quizPomodoroBridge";
import { BuddyRoom, BuddyRoomInteractiveScene } from "../components/buddy/BuddyRoom";
import { analyzeBuddyText } from "../components/buddy/actions/buddyActionResolver";
import type { BuddySceneState } from "../components/buddy/BuddyScene";
import { Live2DBuddyCanvas } from "../components/buddy/Live2DBuddyCanvas";
import { owner2PrimaryBuddy2DContract } from "../components/buddy/owner2Buddy2DContract";
import type { BuddyRoomFeedItem } from "../components/buddy/useOwner2BuddyRoomExperience";
import { useActiveBuddy } from "../components/buddy/useActiveBuddy";
import { BuddyRoomBackgroundId, useBuddyRoomPreferences } from "../components/buddy/useBuddyRoomPreferences";
import { useCompanionModelStore } from "../components/buddy/useCompanionModelStore";
import { useOwner2BuddyRoomExperience } from "../components/buddy/useOwner2BuddyRoomExperience";
import { useUserStats } from "../features/user-stats/UserStatsProvider";
import { NotificationPermissionCard } from "../features/notifications/NotificationPermissionCard";
import { StudyReminderSettings } from "../features/notifications/StudyReminderSettings";
import { getLocalizedChasamSkinContent } from "../i18n/contentLocalization";
import { applyBuddyReward } from "../services/buddiesApi";
import { recordQuestProgressEvent } from "../services/missionsApi";
import { resumeQuizTimer } from "../services/quizzesApi";
import { USER_STATS_UPDATED_EVENT } from "../services/userStatsEvents";
import type { ApiUser, BreakQuest, BreakQuestResult, Quiz } from "../services/types";

import { BreakQuestJourneyPanel } from "../components/buddy/BreakQuestJourneyPanel";
import { fetchMotivationalLines, type ApiNewsfeedItem } from "../services/newsfeedApi";

const BuddyScene = lazy(() => import("../components/buddy/BuddyScene").then((module) => ({ default: module.BuddyScene })));

const chasamSkins = [
  {
    chip: "Starter",
    description: "Bản gốc gọn gàng, nhẹ nhàng và hợp với không gian phòng học.",
    id: "default",
    image: "/buddies/chasam/icon.png",
    label: "Classic Chasam",
    modelUrl: "/buddies/chasam/011chasham.model3.json",
  },
  {
    chip: "Reward",
    description: "Skin reward ấm áp, nổi bật vừa đủ và hợp với không gian học trong room.",
    id: "maneki",
    image: "/buddies/skinchasam/140maneki/icon.png",
    label: "Maneki Gift",
    modelUrl: "/buddies/skinchasam/140maneki/140maneki.model3.json",
  },
  {
    chip: "Reward",
    description: "Skin phong cách Mega công nghệ.",
    id: "mega",
    image: "/buddies/skinchasam/045mega/icon.png",
    label: "Mega Tech",
    modelUrl: "/buddies/skinchasam/045mega/045mega.model3.json",
  },
  {
    chip: "Reward",
    description: "Skin Thiên thần trắng sáng tinh khôi.",
    id: "tenshi",
    image: "/buddies/skinchasam/050tenshi/icon.png",
    label: "Tenshi Angel",
    modelUrl: "/buddies/skinchasam/050tenshi/050tenshi.model3.json",
  },
  {
    chip: "Reward",
    description: "Skin Tiểu quỷ tinh nghịch cá tính.",
    id: "devil",
    image: "/buddies/skinchasam/059devil/icon.png",
    label: "Devil Trick",
    modelUrl: "/buddies/skinchasam/059devil/059devil.model3.json",
  },
] as const;

const chasamMotions = [
  { id: "taiki", index: 1 },
  { id: "gsku", index: 0 },
] as const;

const MODE_SWITCH_DEBOUNCE_MS = 240;

function pickNextChasamMotion(
  currentMotionId: (typeof chasamMotions)[number]["id"],
  stateKey: ReturnType<typeof resolveDemoStateKey>,
) {
  const alternatives = chasamMotions.filter((motion) => motion.id !== currentMotionId);
  const fallbackMotion = alternatives[0] ?? chasamMotions[0];

  if (stateKey === "excited") {
    return Math.random() < 0.7
      ? chasamMotions.find((motion) => motion.id === "gsku") ?? fallbackMotion
      : fallbackMotion;
  }

  if (stateKey === "sleepy") {
    return Math.random() < 0.75
      ? chasamMotions.find((motion) => motion.id === "taiki") ?? fallbackMotion
      : fallbackMotion;
  }

  return Math.random() < 0.55
    ? fallbackMotion
    : chasamMotions.find((motion) => motion.id === currentMotionId) ?? fallbackMotion;
}

type DemoBuddyStats = {
  energy: number;
  focus: number;
  motivation: number;
};

type BuddyRewardAction = "spin" | "jump" | "happyDance" | "laugh" | "stars";
type BuddyVoicePlacementKey = "scene-mobile" | "scene-desktop" | "fullscreen";
type CompanionLineTone = "gentle" | "focus" | "celebrate" | "care";

type CompanionLine = {
  cta?: string;
  source: string;
  text: string;
  tone: CompanionLineTone;
};

type BuddyRewardBurst = {
  action: BuddyRewardAction;
  id: number;
  label: string;
  source: string;
};

type UnlockedBuddyReward = BuddyRewardBurst & {
  detail: string;
};

const STUDY_REMINDER_UI_HIDDEN_KEY = "study-buddy:buddy-room-study-reminder-hidden";
const USER_STATS_CACHE_KEY = "study-buddy-user-stats-cache";
const BUDDY_VOICE_DRAG_LIMITS: Record<BuddyVoicePlacementKey, { bottom: number; left: number; right: number; top: number }> = {
  "scene-desktop": { left: -220, right: 220, top: -30, bottom: 260 },
  "scene-mobile": { left: -140, right: 140, top: -18, bottom: 180 },
  fullscreen: { left: -240, right: 240, top: -24, bottom: 220 },
};

function getUserStatsCacheKey(userId: string | number | null | undefined) {
  return userId ? `${USER_STATS_CACHE_KEY}:${String(userId)}` : USER_STATS_CACHE_KEY;
}

function readCachedJson<T>(storageKey: string): T | null {
  if (typeof window === "undefined") return null;

  try {
    const raw = window.localStorage.getItem(storageKey);
    return raw ? JSON.parse(raw) as T : null;
  } catch {
    return null;
  }
}

function readCachedUserStats(storageKey: string): ApiUser | null {
  const cached = readCachedJson<ApiUser | { data?: ApiUser }>(storageKey);
  if (!cached) return null;
  if (typeof cached === "object" && "data" in cached) {
    return cached.data ?? null;
  }
  return cached as ApiUser;
}

function clampStat(value: number) {
  return Math.max(0, Math.min(100, value));
}

function clampVoiceOffset(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function resolveDemoStateKey(stats: DemoBuddyStats) {
  if (stats.motivation >= 82) return "excited" as const;
  if (stats.motivation >= 62) return "happy" as const;
  if (stats.motivation >= 38) return "idle" as const;
  return "sleepy" as const;
}

const rewardActionOrder: BuddyRewardAction[] = ["spin", "jump", "happyDance", "laugh", "stars"];

const rewardActionMeta: Record<
  BuddyRewardAction,
  {
    detail: string;
    expressionId: string;
    icon: LucideIcon;
    label: string;
    motionId: (typeof chasamMotions)[number]["id"];
  }
> = {
  spin: {
    detail: "Buddy xoay một vòng mừng bạn vừa học xong.",
    expressionId: "niyari",
    icon: RotateCw,
    label: "Spin",
    motionId: "gsku",
  },
  jump: {
    detail: "Buddy nhảy lên để ăn mừng quest hoàn thành.",
    expressionId: "niyari",
    icon: Zap,
    label: "Jump",
    motionId: "gsku",
  },
  happyDance: {
    detail: "Buddy làm một điệu nhảy nhỏ riêng cho phiên học này.",
    expressionId: "niyari",
    icon: Sparkles,
    label: "Happy dance",
    motionId: "gsku",
  },
  laugh: {
    detail: "Mở khóa voice line cười và biểu cảm vui hơn.",
    expressionId: "niyari",
    icon: Laugh,
    label: "Laugh line",
    motionId: "gsku",
  },
  stars: {
    detail: "Sao nhỏ xuất hiện quanh Buddy khi bạn xong task.",
    expressionId: "niyari",
    icon: Stars,
    label: "Star particles",
    motionId: "gsku",
  },
};

function getDefaultCompanionLine(language: "vi" | "en"): CompanionLine {
  if (language === "en") {
    return {
      cta: "Start a tiny quest",
      source: "Buddy hint",
      text: "If you finish this quest, I will do a little performance for you.",
      tone: "focus",
    };
  }

  return {
    cta: "Bắt đầu quest nhỏ",
    source: "Buddy gợi ý",
    text: "Nếu bạn xong quest này, tôi sẽ biểu diễn cho bạn xem.",
    tone: "focus",
  };
}

function applyStatDelta(stats: DemoBuddyStats, delta: Partial<DemoBuddyStats>) {
  return {
    energy: clampStat(stats.energy + (delta.energy ?? 0)),
    focus: clampStat(stats.focus + (delta.focus ?? 0)),
    motivation: clampStat(stats.motivation + (delta.motivation ?? 0)),
  };
}

function resolveBuddyReactionAnimation(action?: BuddyRewardAction) {
  if (!action) {
    return { rotate: 0, scale: 1, x: 0, y: 0 };
  }
  if (action === "spin") {
    return { rotate: [0, 10, -10, 360, 0], scale: [1, 1.04, 1] };
  }
  if (action === "jump") {
    return { y: [0, -26, 0, -12, 0], scale: [1, 1.04, 0.98, 1] };
  }
  if (action === "happyDance") {
    return { rotate: [0, -4, 5, -3, 3, 0], x: [0, -10, 10, -6, 6, 0], scale: [1, 1.03, 1] };
  }
  if (action === "laugh") {
    return { rotate: [0, -3, 3, -2, 2, 0], scale: [1, 1.04, 1.02, 1.04, 1] };
  }
  return { scale: [1, 1.05, 1], y: [0, -10, 0] };
}

function resolveBuddy3DReactionCue(action?: BuddyRewardAction, nonce?: number) {
  if (!action || !nonce) return null;

  const actionMap: Record<BuddyRewardAction, { action: string; mood: "happy" | "focus" | "levelUp" }> = {
    spin: { action: "spin", mood: "levelUp" },
    jump: { action: "jump", mood: "levelUp" },
    happyDance: { action: "clapping", mood: "happy" },
    laugh: { action: "greeting", mood: "happy" },
    stars: { action: "lookAround", mood: "focus" },
  };

  return {
    ...actionMap[action],
    nonce,
  };
}

const chasamRoomThemes: Record<
  BuddyRoomBackgroundId,
  {
    backgroundClass: string;
    floorClass: string;
    image: string;
    layout: { scale: number; x: number; y: number };
    overlayClass: string;
  }
> = {
  cozy: {
    backgroundClass: "bg-[radial-gradient(circle_at_top,rgba(255,248,249,0.96),rgba(255,240,244,0.74)_40%,rgba(255,255,255,0.96)_100%)]",
    floorClass: "bg-rose-200/28",
    image: "/2d_backgrounds/cozy_study_room.png",
    layout: { scale: 0.082, x: 0.5, y: 0.72 },
    overlayClass: "bg-[linear-gradient(180deg,rgba(255,255,255,0.08),rgba(15,23,42,0.10))]",
  },
  plant: {
    backgroundClass: "bg-[radial-gradient(circle_at_top,rgba(246,255,249,0.96),rgba(232,251,238,0.72)_42%,rgba(255,255,255,0.96)_100%)]",
    floorClass: "bg-emerald-200/24",
    image: "/2d_backgrounds/bright plant-themed study room.png",
    layout: { scale: 0.08, x: 0.5, y: 0.715 },
    overlayClass: "bg-[linear-gradient(180deg,rgba(255,255,255,0.05),rgba(6,78,59,0.08))]",
  },
  night: {
    backgroundClass: "bg-[radial-gradient(circle_at_top,rgba(226,232,240,0.94),rgba(203,213,225,0.74)_44%,rgba(241,245,249,0.96)_100%)]",
    floorClass: "bg-sky-200/18",
    image: "/2d_backgrounds/calm night study room.png",
    layout: { scale: 0.079, x: 0.505, y: 0.71 },
    overlayClass: "bg-[linear-gradient(180deg,rgba(255,255,255,0.02),rgba(15,23,42,0.18))]",
  },
  space: {
    backgroundClass: "bg-[radial-gradient(circle_at_top,rgba(240,244,255,0.96),rgba(221,232,255,0.74)_42%,rgba(248,250,252,0.96)_100%)]",
    floorClass: "bg-indigo-200/20",
    image: "/2d_backgrounds/a dreamy space-themed study room.png",
    layout: { scale: 0.078, x: 0.505, y: 0.708 },
    overlayClass: "bg-[linear-gradient(180deg,rgba(255,255,255,0.04),rgba(49,46,129,0.12))]",
  },
};

const roomThemeLabels: Record<BuddyRoomBackgroundId, { chip: string; label: string }> = {
  cozy: { chip: "Warm", label: "Cozy" },
  plant: { chip: "Fresh", label: "Plant" },
  night: { chip: "Calm", label: "Night" },
  space: { chip: "Dream", label: "Space" },
};

const themeBackgroundFallbackIds: Record<BuddyRoomBackgroundId, string> = {
  cozy: "study-room-sunlit",
  plant: "forest-path-bright",
  night: "cozy-night",
  space: "neon-tech",
};

const buddy2DLayoutOverrides: Array<{
  match: string;
  layout: { scale: number; x: number; y: number };
}> = [
  { match: "/buddies/skinchasam/140maneki/", layout: { scale: 0.073, x: 0.5, y: 0.734 } },
  { match: "/buddies/skinchasam/045mega/", layout: { scale: 0.071, x: 0.5, y: 0.728 } },
  { match: "/buddies/skinchasam/050tenshi/", layout: { scale: 0.069, x: 0.5, y: 0.724 } },
  { match: "/buddies/skinchasam/059devil/", layout: { scale: 0.07, x: 0.5, y: 0.726 } },
  { match: "/buddies/kanisan/", layout: { scale: 0.071, x: 0.5, y: 0.726 } },
  { match: "/buddies/C-01/", layout: { scale: 0.069, x: 0.502, y: 0.722 } },
  { match: "/buddies/Pichu/", layout: { scale: 0.064, x: 0.5, y: 0.742 } },
  { match: "/buddies/hamster/", layout: { scale: 0.068, x: 0.5, y: 0.734 } },
  { match: "/buddies/purin/", layout: { scale: 0.067, x: 0.5, y: 0.736 } },
  { match: "/buddies/kemo/", layout: { scale: 0.066, x: 0.502, y: 0.728 } },
];

function scaleLive2DRoomLayout(
  layout: { scale: number; x: number; y: number },
  options: { scaleMultiplier: number; yOffset: number },
) {
  return {
    ...layout,
    scale: Number((layout.scale * options.scaleMultiplier).toFixed(4)),
    y: Math.min(0.84, Number((layout.y + options.yOffset).toFixed(3))),
  };
}

function resolveBuddy2DRoomBaseLayout(
  modelUrl: string | undefined,
  fallbackLayout: { scale: number; x: number; y: number },
) {
  if (!modelUrl) return fallbackLayout;

  const matchedLayout = buddy2DLayoutOverrides.find((entry) => modelUrl.includes(entry.match))?.layout;
  return matchedLayout ?? fallbackLayout;
}

function resolveSharedRoomThemeId(
  selectedBackgroundId: string | undefined,
  fallbackThemeId: BuddyRoomBackgroundId,
): BuddyRoomBackgroundId {
  if (!selectedBackgroundId) return fallbackThemeId;

  const normalizedId = selectedBackgroundId.toLowerCase();

  if (normalizedId.includes("night")) return "night";
  if (normalizedId.includes("forest") || normalizedId.includes("lake") || normalizedId.includes("meadow") || normalizedId.includes("plant")) {
    return "plant";
  }
  if (normalizedId.includes("space") || normalizedId.includes("neon") || normalizedId.includes("pastel") || normalizedId.includes("tech")) {
    return "space";
  }

  return "cozy";
}

const MOTIVATIONAL_LINE_INTERVAL_MS = 18000;

function normalizeMotivationalLines(lines: string[]): string[] {
  return lines.map(l => l.trim()).filter(l => l.length > 0);
}

function repairMojibake(value?: string) {
  if (!value) return value;

  try {
    const repaired = decodeURIComponent(escape(value));
    return repaired === value ? value : repaired;
  } catch {
    return value;
  }
}

function shuffleMotivationalLines(lines: string[]): string[] {
  const arr = [...lines];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function pickNextMotivationalLine(queue: string[], lastShown: string | null): { nextLine: string; nextQueue: string[] } | null {
  if (queue.length === 0) return null;
  // Try to find a line different from the last shown
  const idx = queue.findIndex(l => l !== lastShown);
  if (idx !== -1) {
    const nextLine = queue[idx];
    const nextQueue = [...queue.slice(0, idx), ...queue.slice(idx + 1)];
    return { nextLine, nextQueue };
  }
  // Fallback if all remaining lines equal lastShown
  const nextLine = queue[0];
  const nextQueue = queue.slice(1);
  return { nextLine, nextQueue };
}

export function BuddyRoomPage() {
  const { t, i18n } = useTranslation();
  const currentLanguage = i18n.language.startsWith("en") ? "en" : "vi";
  const location = useLocation();
  const navigate = useNavigate();
  const { mode, user } = useAuth();
  const quizSessionUserKey = getQuizPomodoroSessionUserKey(user?.id, mode);
  const { activeBuddy } = useActiveBuddy();
  const {
    activeEquippedModel,
    selectBackground,
    selectedBackground,
  } = useCompanionModelStore();
  const { refreshStats, stats: sharedUserStats } = useUserStats();
  const { preferences, setBackgroundId, setChasamSkinId } = useBuddyRoomPreferences();
  const [activeMotionId, setActiveMotionId] = useState<(typeof chasamMotions)[number]["id"]>("taiki");
  const [interactionExpressionId, setInteractionExpressionId] = useState<string | null>(null);
  const [motionNonce, setMotionNonce] = useState(0);
  const [isSkinTrayOpen, setIsSkinTrayOpen] = useState(false);
  const [demoStats, setDemoStats] = useState<DemoBuddyStats>({
    energy: clampStat(activeBuddy.energy ?? 76),
    focus: clampStat(activeBuddy.focus ?? 68),
    motivation: clampStat(activeBuddy.motivation ?? 84),
  });
  const userStatsCacheKey = getUserStatsCacheKey(user?.id);
  const [userStats, setUserStats] = useState<ApiUser | null>(() => (mode === "authenticated" ? readCachedUserStats(userStatsCacheKey) : null));
  const [companionLine, setCompanionLine] = useState<CompanionLine>(() => getDefaultCompanionLine(currentLanguage));
  const [motivationalQueue, setMotivationalQueue] = useState<string[]>([]);
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [breakFlowStage, setBreakFlowStage] = useState<"idle" | "news" | "vocab" | "quiz" | "result">("idle");
  const [activeBreakArticle, setActiveBreakArticle] = useState<ApiNewsfeedItem | null>(null);
  const [generatedBreakQuest, setGeneratedBreakQuest] = useState<BreakQuest | null>(null);
  const [isBreakQuestLoading, setIsBreakQuestLoading] = useState(false);
  const [breakQuestError, setBreakQuestError] = useState("");
  const [breakQuestAnswers, setBreakQuestAnswers] = useState<Record<string, number>>({});
  const [breakQuestResult, setBreakQuestResult] = useState<BreakQuestResult | null>(null);
  const [isNewsHidden, setIsNewsHidden] = useState(false);
  const [rewardBurst, setRewardBurst] = useState<BuddyRewardBurst | null>(null);
  const [unlockedRewards, setUnlockedRewards] = useState<UnlockedBuddyReward[]>([]);
  const [lastCompanionInteractionAt, setLastCompanionInteractionAt] = useState(() => Date.now());
  const [breakReturnHintShown, setBreakReturnHintShown] = useState(false);
  const [activeQuizSession, setActiveQuizSession] = useState(() => readActiveQuizPomodoroSession(quizSessionUserKey));
  const [isFullScreenNewsHidden, setIsFullScreenNewsHidden] = useState(false);
  const [isStudyReminderUIHidden, setIsStudyReminderUIHidden] = useState(() => {
    if (typeof window === "undefined") return false;
    return window.localStorage.getItem(STUDY_REMINDER_UI_HIDDEN_KEY) === "true";
  });
  const [buddyVoiceOffsets, setBuddyVoiceOffsets] = useState<Record<BuddyVoicePlacementKey, { x: number; y: number }>>({
    "scene-desktop": { x: 0, y: 0 },
    "scene-mobile": { x: 0, y: 0 },
    fullscreen: { x: 0, y: 0 },
  });
  const desiredViewMode: "2d" | "3d" = activeEquippedModel ? "3d" : "2d";
  const [viewMode, setViewMode] = useState<"2d" | "3d">(desiredViewMode);
  const [loadingMode, setLoadingMode] = useState<"2d" | "3d" | null>(desiredViewMode === "3d" ? "3d" : null);
  const [activeRenderToken, setActiveRenderToken] = useState(0);
  const [modeLoadError, setModeLoadError] = useState("");
  const rewardSequenceRef = useRef(0);
  const motivationalQueueRef = useRef<string[]>([]);
  const lastShownMotivationalLineRef = useRef<string | null>(null);
  const motivationalLinesRequestInFlightRef = useRef(false);
  const interactionExpressionTimeoutRef = useRef<number | null>(null);
  const modeRequestIdRef = useRef(0);
  const modeSwitchTimeoutRef = useRef<number | null>(null);

  const chasamSkinsLocalized = useMemo(
    () =>
      chasamSkins.map((skin) => {
        const localized = getLocalizedChasamSkinContent(skin.id, i18n.language);
        return {
          ...skin,
          chip: localized?.chip ?? skin.chip,
          description: localized?.description ?? skin.description,
          label: localized?.label ?? skin.label,
        };
      }),
    [i18n.language],
  );
  const activeChasamSkin =
    chasamSkinsLocalized.find((skin) => skin.id === preferences.chasamSkinId) ?? chasamSkinsLocalized[0];
  const derived2DStateKey = useMemo(() => resolveDemoStateKey(demoStats), [demoStats]);
  const owner2Experience = useOwner2BuddyRoomExperience({
    activeBuddyId: activeBuddy.id,
    energy: demoStats.energy,
    focus: demoStats.focus,
    hasEquippedRewardSkin: preferences.chasamSkinId !== "default",
    mood: activeBuddy.mood,
    motivation: demoStats.motivation,
  });

  const activeMotion = chasamMotions.find((motion) => motion.id === activeMotionId) ?? chasamMotions[0];

  const isChasam2D = activeBuddy.id === owner2PrimaryBuddy2DContract.buddyId && viewMode === "2d";
  const activeRoomRenderKey = `buddy:${viewMode}:${activeEquippedModel?.id ?? activeBuddy.id}:${activeRenderToken}`;

  const live2dModelUrl = useMemo(() => {
    const buddyId = activeBuddy.id.toLowerCase();
    if (buddyId === "chasam") return activeChasamSkin.modelUrl;
    if (buddyId === "kanisan") return "/buddies/kanisan/kanisan.model3.json";
    if (buddyId === "c01") return "/buddies/C-01/C-01.model3.json";
    if (buddyId === "pichu") return "/buddies/Pichu/Pichu.model3.json";
    if (buddyId === "hamster") return "/buddies/hamster/Hamster.model3.json";
    if (buddyId === "purin") return "/buddies/purin/purin.model3.json";
    if (buddyId === "kemo") return "/buddies/kemo/kemo.model3.json";
    return undefined;
  }, [activeBuddy.id, activeChasamSkin.modelUrl]);

  const isLive2DBuddy = viewMode === "2d" && live2dModelUrl !== undefined;
  const sharedRoomThemeId = useMemo(
    () => resolveSharedRoomThemeId(selectedBackground?.id, preferences.backgroundId),
    [preferences.backgroundId, selectedBackground?.id],
  );
  const chasamRoomTheme = chasamRoomThemes[sharedRoomThemeId] ?? chasamRoomThemes.cozy;
  const roomBackgroundImage = selectedBackground?.imageUrl ?? chasamRoomTheme.image ?? "";
  const buddy2DRoomBaseLayout = useMemo(
    () => resolveBuddy2DRoomBaseLayout(live2dModelUrl, chasamRoomTheme.layout),
    [chasamRoomTheme.layout, live2dModelUrl],
  );
  const inlineLive2DLayout = useMemo(
    () => scaleLive2DRoomLayout(buddy2DRoomBaseLayout, { scaleMultiplier: 1.34, yOffset: -0.012 }),
    [buddy2DRoomBaseLayout],
  );
  const fullscreenLive2DLayout = useMemo(
    () => scaleLive2DRoomLayout(buddy2DRoomBaseLayout, { scaleMultiplier: 1.58, yOffset: -0.004 }),
    [buddy2DRoomBaseLayout],
  );
  const contractState = owner2PrimaryBuddy2DContract.states[isLive2DBuddy ? derived2DStateKey : owner2Experience.resolvedStateKey];
  const activeExpressionId = interactionExpressionId ?? contractState.expressionId;
  const rewardAnimation = useMemo(() => resolveBuddyReactionAnimation(rewardBurst?.action), [rewardBurst?.action]);
  const buddy3DReactionCue = useMemo(
    () => resolveBuddy3DReactionCue(rewardBurst?.action, rewardBurst?.id),
    [rewardBurst?.action, rewardBurst?.id],
  );
  const routeState = (location.state as { mode?: string; returnTo?: string } | null) ?? null;
  const isPomodoroBreakMode = Boolean(activeQuizSession?.isOnBreak);
  const activeBreakDurationSeconds = activeQuizSession?.breakDurationSeconds ?? 5 * 60;
  const activeBreakSecondsLeft = getQuizPomodoroSecondsLeft(activeQuizSession);
  const isQuizLocked = Boolean(activeQuizSession) && !isPomodoroBreakMode;

  useEffect(() => () => {
    if (modeSwitchTimeoutRef.current) {
      window.clearTimeout(modeSwitchTimeoutRef.current);
    }
  }, []);

  useEffect(() => {
    const nextRequestId = modeRequestIdRef.current + 1;
    modeRequestIdRef.current = nextRequestId;
    setModeLoadError("");

    if (modeSwitchTimeoutRef.current) {
      window.clearTimeout(modeSwitchTimeoutRef.current);
      modeSwitchTimeoutRef.current = null;
    }

    if (desiredViewMode === "2d" || !activeEquippedModel) {
      setLoadingMode("2d");
      setViewMode("2d");
      setActiveRenderToken(nextRequestId);

      const settleFrame = window.requestAnimationFrame(() => {
        if (modeRequestIdRef.current === nextRequestId) {
          setLoadingMode(null);
        }
      });

      return () => window.cancelAnimationFrame(settleFrame);
    }

    setLoadingMode("3d");
    modeSwitchTimeoutRef.current = window.setTimeout(() => {
      if (modeRequestIdRef.current !== nextRequestId) {
        return;
      }

      setViewMode("3d");
      setActiveRenderToken(nextRequestId);
      modeSwitchTimeoutRef.current = null;
    }, MODE_SWITCH_DEBOUNCE_MS);

    return () => {
      if (modeSwitchTimeoutRef.current) {
        window.clearTimeout(modeSwitchTimeoutRef.current);
        modeSwitchTimeoutRef.current = null;
      }
    };
  }, [activeBuddy.id, activeEquippedModel?.id, desiredViewMode]);

  const handleBuddySceneReady = useCallback(
    (renderToken: number) => {
      if (renderToken !== modeRequestIdRef.current || desiredViewMode !== "3d") {
        return;
      }

      setLoadingMode(null);
      setModeLoadError("");
    },
    [desiredViewMode],
  );

  const handleBuddySceneStateChange = useCallback(
    (renderToken: number, sceneState: BuddySceneState) => {
      if (renderToken !== modeRequestIdRef.current || desiredViewMode !== "3d") {
        return;
      }

      if (sceneState.loading) {
        setLoadingMode("3d");
        return;
      }

      if (sceneState.error) {
        setModeLoadError(t("buddy.scene.loadError"));
        setViewMode("2d");
        setLoadingMode(null);
        return;
      }

      if (!sceneState.loading && !sceneState.error) {
        setLoadingMode(null);
      }
    },
    [desiredViewMode, t],
  );
  const isLockedUntilFirstQuiz = mode === "authenticated" && !isPomodoroBreakMode && (userStats?.quizCompleted ?? 0) <= 0;
  const displayBuddyStats = {
    level: activeBuddy.level,
    nextLevelXp: activeBuddy.nextLevelXp,
    xp: activeBuddy.xp,
  };
  const buddyRoomFallback = (
    <div className="overflow-hidden rounded-[1.85rem] border border-border/70 bg-card/60 p-6 text-sm font-semibold text-muted-foreground">
      {t("buddy.room.loading3d")}
    </div>
  );
  const buddyVoiceText = repairMojibake(companionLine.text) ?? companionLine.text;
  const buddyVoiceSource = repairMojibake(companionLine.source) ?? companionLine.source;
  const buddyTextActionCue = useMemo(() => ({
    actionIntent: analyzeBuddyText(buddyVoiceText),
    nonce: buddyVoiceText,
    text: buddyVoiceText,
  }), [buddyVoiceText]);
  const buddyVoiceAnchorX = isLive2DBuddy ? chasamRoomTheme.layout.x : 0.5;
  const buddyVoiceSide: "left" | "right" =
    buddyVoiceAnchorX >= 0.56 ? "left" : buddyVoiceAnchorX <= 0.44 ? "right" : viewMode === "3d" ? "right" : "left";

  const handleBuddyVoiceDragEnd = (placement: BuddyVoicePlacementKey, offset: { x: number; y: number }) => {
    const bounds = BUDDY_VOICE_DRAG_LIMITS[placement];
    setBuddyVoiceOffsets((current) => {
      const previous = current[placement];
      return {
        ...current,
        [placement]: {
          x: clampVoiceOffset(previous.x + offset.x, bounds.left, bounds.right),
          y: clampVoiceOffset(previous.y + offset.y, bounds.top, bounds.bottom),
        },
      };
    });
  };

  const renderBuddyVoiceCard = (className = "") => (
    <div
      className={`relative rounded-[1.25rem] border border-white/65 bg-white/88 px-4 py-3 text-slate-900 shadow-[0_16px_36px_rgba(15,23,42,0.12)] backdrop-blur-md dark:border-white/12 dark:bg-[linear-gradient(180deg,rgba(15,23,42,0.92),rgba(10,18,34,0.96))] dark:text-slate-50 dark:shadow-[0_20px_44px_rgba(2,6,23,0.34)] ${className}`}
    >
      <div className="flex items-center justify-between gap-3 text-[11px] font-black uppercase tracking-[0.12em] text-slate-500 dark:text-slate-300">
        <span className="inline-flex items-center gap-2">
          <Sparkles size={12} /> {t("buddy.room.voiceLabel")}
        </span>
        <span className="inline-flex items-center rounded-full bg-slate-900/8 px-2 py-1 text-slate-500 dark:bg-white/10 dark:text-slate-300">
          <GripHorizontal size={12} />
        </span>
      </div>
      <p className="mt-2 text-sm font-semibold leading-5 text-slate-800 dark:text-slate-50 md:text-[14px]">{buddyVoiceText}</p>
      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        <span className="rounded-full bg-slate-900/10 px-2 py-1 text-[10px] font-black uppercase tracking-[0.12em] text-slate-600 dark:bg-white/10 dark:text-slate-200">
          {buddyVoiceSource}
        </span>
        <span className="rounded-full bg-slate-900/10 px-2 py-1 text-[10px] font-black uppercase tracking-[0.12em] text-slate-600 dark:bg-white/10 dark:text-slate-200">
          {t("buddy.room.joyLabel", { value: demoStats.motivation })}
        </span>
      </div>
    </div>
  );

  const renderDraggableBuddyVoiceCard = (placement: BuddyVoicePlacementKey, className = "") => {
    const offset = buddyVoiceOffsets[placement];

    return (
      <motion.div
        className="pointer-events-auto cursor-grab active:cursor-grabbing"
        drag
        dragElastic={0.08}
        dragMomentum={false}
        onDragEnd={(_, info) => handleBuddyVoiceDragEnd(placement, info.offset)}
        style={{ x: offset.x, y: offset.y, touchAction: "none" }}
        whileTap={{ scale: 0.985 }}
      >
        {renderBuddyVoiceCard(className)}
      </motion.div>
    );
  };

  const renderBuddyVoiceBubble = (
    side: "left" | "right" = "left",
    className = "",
    options?: {
      desktopOnly?: boolean;
      inlineOnMobile?: boolean;
      mobileClassName?: string;
    },
  ) => (
    <>
      {options?.inlineOnMobile !== false ? (
        <div
          className={`pointer-events-none absolute inset-x-3 top-3 z-20 flex md:hidden sm:inset-x-4 sm:top-4 ${
            side === "right" ? "justify-end" : "justify-start"
          } ${className} ${options?.mobileClassName ?? ""}`}
        >
          {renderDraggableBuddyVoiceCard("scene-mobile", "w-[min(74vw,220px)] px-3 py-2.5 shadow-[0_12px_28px_rgba(15,23,42,0.18)]")}
        </div>
      ) : null}
    </>
  );

  const renderBuddyVoiceInset = (side: "left" | "right" = "left", className = "") => (
    <div
      className={`pointer-events-none absolute inset-x-4 top-4 z-20 hidden md:flex lg:inset-x-6 lg:top-5 ${
        side === "right" ? "justify-end" : "justify-start"
      } ${className}`}
    >
      {renderDraggableBuddyVoiceCard("scene-desktop", "w-[min(34vw,300px)] lg:w-[min(28vw,280px)] xl:w-[270px]")}
    </div>
  );

  const sceneActionButtonClass =
    "pointer-events-auto inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-white/15 bg-slate-950/55 px-3 text-white shadow-[0_12px_32px_rgba(15,23,42,0.18)] backdrop-blur transition hover:bg-slate-900/70";

  const renderSceneActionTray = () => (
    <div className="pointer-events-auto flex max-w-full flex-wrap justify-end gap-2">
      <button
        aria-label={t("buddy.room.expand")}
        className={`${sceneActionButtonClass} w-10 px-0`}
        onClick={() => setIsFullScreen(true)}
        title={t("buddy.room.expand")}
        type="button"
      >
        <Expand size={16} />
      </button>
      {isLive2DBuddy ? (
        <button
          aria-label={t("buddy.room.skinButton")}
          className={`${sceneActionButtonClass} w-10 px-0`}
          disabled={isQuizLocked}
          onClick={() => setIsSkinTrayOpen((current) => !current)}
          title={t("buddy.room.skinButton")}
          type="button"
        >
          <Palette size={16} />
        </button>
      ) : null}
    </div>
  );

  const renderBuddySceneTopOverlay = (side: "left" | "right" = "left") => (
    <div className="pointer-events-none relative hidden min-h-[40px] md:block">
      <div className={`flex ${side === "right" ? "justify-end pr-14" : "justify-start pr-14"}`}>
        {renderDraggableBuddyVoiceCard("scene-desktop", "w-[min(34vw,300px)] lg:w-[min(28vw,280px)] xl:w-[270px]")}
      </div>
      <div className="absolute right-0 top-0">{renderSceneActionTray()}</div>
    </div>
  );

  useEffect(() => {
    window.localStorage.setItem(STUDY_REMINDER_UI_HIDDEN_KEY, String(isStudyReminderUIHidden));
  }, [isStudyReminderUIHidden]);

  useEffect(() => {
    if (mode !== "authenticated") {
      setUserStats(null);
      return;
    }
    setUserStats(sharedUserStats ?? readCachedUserStats(userStatsCacheKey));
  }, [mode, sharedUserStats, userStatsCacheKey]);

  useEffect(() => {
    if (mode !== "authenticated") {
      return undefined;
    }

    let cancelled = false;

    const refreshUserStats = async () => {
      const nextStats = await refreshStats({ silent: true, trigger: "event" });
      if (!cancelled && nextStats) {
        setUserStats(nextStats);
      }
    };

    void refreshUserStats();

    const handleStatsUpdated = () => {
      void refreshUserStats();
    };

    window.addEventListener(USER_STATS_UPDATED_EVENT, handleStatsUpdated);
    return () => {
      cancelled = true;
      window.removeEventListener(USER_STATS_UPDATED_EVENT, handleStatsUpdated);
    };
  }, [mode, refreshStats]);

  const markCompanionInteraction = () => {
    setLastCompanionInteractionAt(Date.now());
    setBreakReturnHintShown(false);
  };

  const triggerModelInteractionExpression = (expressionId = "niyari", durationMs = 1600) => {
    if (interactionExpressionTimeoutRef.current) {
      window.clearTimeout(interactionExpressionTimeoutRef.current);
    }
    setInteractionExpressionId(expressionId);
    interactionExpressionTimeoutRef.current = window.setTimeout(() => {
      setInteractionExpressionId(null);
      interactionExpressionTimeoutRef.current = null;
    }, durationMs);
  };

  const syncMotivationalQueue = (nextQueue: string[]) => {
    motivationalQueueRef.current = nextQueue;
    setMotivationalQueue(nextQueue);
  };

  const ensureMotivationalQueue = async () => {
    if (motivationalLinesRequestInFlightRef.current || motivationalQueueRef.current.length > 0) {
      return;
    }

    motivationalLinesRequestInFlightRef.current = true;
    try {
      const lines = await fetchMotivationalLines(currentLanguage);
      const normalizedLines = normalizeMotivationalLines(lines);
      if (normalizedLines.length > 0) {
        syncMotivationalQueue(shuffleMotivationalLines(normalizedLines));
      }
    } catch (error) {
      console.error("Failed to load motivational lines", error);
    } finally {
      motivationalLinesRequestInFlightRef.current = false;
    }
  };

  const showNextMotivationalLine = async () => {
    if (Date.now() - lastCompanionInteractionAt < MOTIVATIONAL_LINE_INTERVAL_MS) {
      return;
    }

    if (motivationalQueueRef.current.length === 0) {
      await ensureMotivationalQueue();
    }

    const consumed = pickNextMotivationalLine(
      motivationalQueueRef.current,
      lastShownMotivationalLineRef.current,
    );

    if (!consumed?.nextLine) {
      return;
    }

    lastShownMotivationalLineRef.current = consumed.nextLine;
    syncMotivationalQueue(consumed.nextQueue);
    setCompanionLine({
      cta: t("buddy.room.llmNote"),
      source: t("buddy.room.motivationSource"),
      text: consumed.nextLine,
      tone: "focus",
    });
  };

  const playBuddyReward = (action: BuddyRewardAction, source: string) => {
    const rewardMeta = rewardActionMeta[action];
    const rewardId = Date.now() + rewardSequenceRef.current;
    rewardSequenceRef.current += 1;

    setActiveMotionId(rewardMeta.motionId);
    setMotionNonce((value) => value + 1);
    setRewardBurst({
      action,
      id: rewardId,
      label: rewardMeta.label,
      source,
    });
    setUnlockedRewards((current) => {
      const nextReward = {
        action,
        detail: rewardMeta.detail,
        id: rewardId,
        label: rewardMeta.label,
        source,
      };
      return [nextReward, ...current].slice(0, 5);
    });
  };

  const nudgeQuizLock = () => {
    markCompanionInteraction();
    setCompanionLine({
      cta: t("buddy.room.lockNudgeCta"),
      source: t("buddy.room.lockNudgeSource"),
      text: t("buddy.room.lockNudgeText"),
      tone: "care",
    });
  };

  const returnToQuiz = async () => {
    const currentSession = readActiveQuizPomodoroSession(quizSessionUserKey) ?? activeQuizSession;
    const quizRemainingSeconds = Math.max(0, currentSession?.quizRemainingSeconds ?? 0);
    let resumedQuiz: Quiz | undefined = currentSession?.quiz;
    if (resumedQuiz && quizRemainingSeconds > 0) {
      resumedQuiz = {
        ...resumedQuiz,
        expiresAt: new Date(Date.now() + quizRemainingSeconds * 1000).toISOString(),
      };
    }

    const nextSession = patchActiveQuizPomodoroSession({
      breakEndsAt: undefined,
      breakRemainingSeconds: 0,
      isBreakPaused: false,
      isOnBreak: false,
      quiz: resumedQuiz,
    }, quizSessionUserKey);
    setActiveQuizSession(nextSession);

    const quizId = resumedQuiz?.quizId ?? resumedQuiz?.id;
    if (resumedQuiz && quizId && quizRemainingSeconds > 0) {
      try {
        const resumedTimer = await resumeQuizTimer(quizId, quizRemainingSeconds);
        const syncedQuiz = {
          ...resumedQuiz,
          expiresAt: resumedTimer.expiresAt,
        };
        patchActiveQuizPomodoroSession({ quiz: syncedQuiz }, quizSessionUserKey);
      } catch {
        // Keep the local timer resume even if the lightweight sync is unavailable.
      }
    }

    navigate(routeState?.returnTo ?? nextSession?.returnTo ?? "/quiz", {
      state: { restoreQuizSession: true },
    });

    void applyBuddyReward({ activityType: "break_return" }).catch(() => {
      // Let the break flow continue even if the lightweight return reward fails.
    });
  };

  const handlePauseBreak = (secondsLeft: number) => {
    const nextSession = patchActiveQuizPomodoroSession({
      breakEndsAt: undefined,
      breakRemainingSeconds: Math.max(0, secondsLeft),
      isBreakPaused: true,
      isOnBreak: true,
    }, quizSessionUserKey);
    setActiveQuizSession(nextSession);
  };

  const handleResumeBreak = (secondsLeft: number) => {
    const safeSecondsLeft = Math.max(0, secondsLeft);
    const nextSession = patchActiveQuizPomodoroSession({
      breakEndsAt: new Date(Date.now() + safeSecondsLeft * 1000).toISOString(),
      breakRemainingSeconds: safeSecondsLeft,
      isBreakPaused: false,
      isOnBreak: true,
    }, quizSessionUserKey);
    setActiveQuizSession(nextSession);
  };

  const handleResetBreak = (secondsLeft: number) => {
    const safeSecondsLeft = Math.max(60, secondsLeft);
    const nextSession = patchActiveQuizPomodoroSession({
      breakDurationSeconds: safeSecondsLeft,
      breakEndsAt: new Date(Date.now() + safeSecondsLeft * 1000).toISOString(),
      breakRemainingSeconds: safeSecondsLeft,
      isBreakPaused: false,
      isOnBreak: true,
    }, quizSessionUserKey);
    setActiveQuizSession(nextSession);
  };

  useEffect(() => {
    lastShownMotivationalLineRef.current = null;
    motivationalLinesRequestInFlightRef.current = false;
    syncMotivationalQueue([]);
    setCompanionLine(getDefaultCompanionLine(currentLanguage));
    void ensureMotivationalQueue();
  }, [currentLanguage]);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    if (motivationalQueue.length === 0) {
      void ensureMotivationalQueue();
      return undefined;
    }

    const timeoutId = window.setTimeout(() => {
      void showNextMotivationalLine();
    }, MOTIVATIONAL_LINE_INTERVAL_MS);

    return () => window.clearTimeout(timeoutId);
  }, [motivationalQueue, lastCompanionInteractionAt]);

  const resetBreakQuestFlow = () => {
    setBreakFlowStage("idle");
    setActiveBreakArticle(null);
    setGeneratedBreakQuest(null);
    setBreakQuestError("");
    setBreakQuestAnswers({});
    setBreakQuestResult(null);
    setIsBreakQuestLoading(false);
  };

  const handleOpenNewsQuest = async (article: ApiNewsfeedItem) => {
    if (isQuizLocked) {
      nudgeQuizLock();
      return;
    }
    resetBreakQuestFlow();
    setActiveBreakArticle(article);
    setBreakFlowStage("news");
    setIsBreakQuestLoading(true);
    setLastCompanionInteractionAt(Date.now());
    void recordQuestProgressEvent("READ_NEWS").catch(() => {});
    
    setCompanionLine({
      cta: "Đang tạo Break Quest...",
      source: "break-quest",
      text: "Đợi xíu, mình đang đọc và tạo quiz từ bài báo này cho bạn nha...",
      tone: "focus"
    });

    try {
      import("../services/newsfeedApi").then(({ generateBreakQuest }) => {
        generateBreakQuest(article, currentLanguage).then(quest => {
          setGeneratedBreakQuest(quest);
          setCompanionLine({
            cta: "Break Quest Ready",
            source: "break-quest",
            text: quest.companionLines?.[0] ?? "Xong rồi! Bạn xem tóm tắt và làm thử quiz xem sao nhé.",
            tone: "gentle"
          });
          setIsBreakQuestLoading(false);
        }).catch(err => {
          console.error(err);
          setBreakQuestError("Không tạo được Break Quest từ bài news này. Bạn có thể bấm thử lại để dùng bài dự phòng.");
          setCompanionLine({
            cta: "Lỗi tạo Quest",
            source: "error",
            text: "Hic, bài này khó hiểu quá mình làm không kịp. Chắc xài đỡ bài tiếng Việt này nhen.",
            tone: "care"
          });
          setIsBreakQuestLoading(false);
        });
      });
    } catch (err) {
      setIsBreakQuestLoading(false);
    }
  };

  const handleAnswerSelect = (questionId: string, optionIndex: number) => {
    setBreakQuestAnswers(prev => ({ ...prev, [questionId]: optionIndex }));
    setLastCompanionInteractionAt(Date.now());
  };

  const handleSubmitBreakQuest = () => {
    if (!generatedBreakQuest) return;
    let score = 0;
    generatedBreakQuest.questions.forEach(q => {
      if (breakQuestAnswers[q.id] === q.correctIndex) score++;
    });
    setBreakQuestResult({ correctCount: score, totalQuestions: generatedBreakQuest.questions.length });
    setBreakFlowStage("result");
    setLastCompanionInteractionAt(Date.now());
    const isPerfect = score === generatedBreakQuest.questions.length;
    setCompanionLine({
      cta: "Quest Score",
      source: "break-quest",
      text: isPerfect ? "Wow! Bạn đúng hết luôn kìa, đỉnh quá!" : `Bạn đúng ${score}/${generatedBreakQuest.questions.length} câu. Tiếp tục cố gắng nhé!`,
      tone: isPerfect ? "celebrate" : "gentle"
    });
  };

  const handleCloseBreakQuest = () => {
    resetBreakQuestFlow();
    setLastCompanionInteractionAt(Date.now());
  };

  const handleNewsfeedQuestAction = (item: BuddyRoomFeedItem) => {
    const article: ApiNewsfeedItem = {
      id: item.id,
      title: item.title,
      summary: item.summary,
      source: item.source,
      publishedAt: new Date().toISOString(),
      imageUrl: item.imageUrl,
    };
    handleOpenNewsQuest(article);
  };

  const handleBuddyTap = () => {
    if (isQuizLocked) {
      nudgeQuizLock();
      return;
    }
    markCompanionInteraction();
    setCompanionLine({
      cta: "Buddy tapped",
      source: "interaction",
      text: "Bạn chạm mình rồi đó. Hãy mở Full Screen để nhận Break Quest nhé!",
      tone: "gentle",
    });
    triggerModelInteractionExpression();
    setMotionNonce((value) => value + 1);
    void recordQuestProgressEvent("INTERACT_BUDDY").catch(() => {});
  };

  const handleSkinSelect = (skin: (typeof chasamSkinsLocalized)[number]) => {
    if (isQuizLocked) {
      nudgeQuizLock();
      return;
    }
    markCompanionInteraction();
    setChasamSkinId(skin.id);
    setIsSkinTrayOpen(false);
    setDemoStats((current) => applyStatDelta(current, { motivation: skin.id === activeChasamSkin.id ? 1 : 5 }));
    playBuddyReward("stars", "Skin reaction");
    setCompanionLine({
      cta: "Thử quest với skin mới",
      source: "Skin reaction",
      text: skin.id === "maneki"
        ? "Bộ đồ mới hợp với phòng quá. Mình sẽ dùng skin này để ăn mừng quest tiếp theo."
        : "Quay về classic cũng ổn lắm. Mình sẵn sàng học tiếp với bạn.",
      tone: "celebrate",
    });
  };

  const handleBreakReturn = () => {
    if (isQuizLocked) {
      nudgeQuizLock();
      return;
    }
    markCompanionInteraction();
    setDemoStats((current) => applyStatDelta(current, { energy: 8, focus: 4, motivation: 3 }));
    setCompanionLine({
      cta: "Focus nhẹ lại",
      source: "Break return",
      text: "Quay lại rồi hả. Mình giữ nhịp nhẹ thôi, bắt đầu một quest ngắn nữa nhé.",
      tone: "care",
    });
  };

  useEffect(() => {
    setDemoStats({
      energy: clampStat(activeBuddy.energy ?? 76),
      focus: clampStat(activeBuddy.focus ?? 68),
      motivation: clampStat(activeBuddy.motivation ?? 84),
    });
  }, [activeBuddy.energy, activeBuddy.focus, activeBuddy.id, activeBuddy.motivation]);

  useEffect(() => {
    if (!isLive2DBuddy) return;
    const celebratory = ["praise", "celebrate", "surprised", "wave"].includes(buddyTextActionCue.actionIntent);
    setActiveMotionId(celebratory ? "gsku" : contractState.motionId as (typeof chasamMotions)[number]["id"]);
    setMotionNonce((value) => value + 1);
  }, [buddyTextActionCue.actionIntent, buddyTextActionCue.nonce, contractState.motionId, isLive2DBuddy, preferences.chasamSkinId]);

  useEffect(() => {
    if (!isLive2DBuddy) return;

    const timeoutId = window.setTimeout(() => {
      setActiveMotionId((currentMotionId) => {
        const nextMotion = pickNextChasamMotion(currentMotionId, derived2DStateKey);
        return nextMotion.id;
      });
      setMotionNonce((value) => value + 1);
    }, 3200 + Math.floor(Math.random() * 2200));

    return () => window.clearTimeout(timeoutId);
  }, [buddyTextActionCue.nonce, derived2DStateKey, isLive2DBuddy, motionNonce]);

  useEffect(() => {
    setInteractionExpressionId(null);
    if (interactionExpressionTimeoutRef.current) {
      window.clearTimeout(interactionExpressionTimeoutRef.current);
      interactionExpressionTimeoutRef.current = null;
    }
  }, [activeBuddy.id, preferences.chasamSkinId, viewMode]);

  useEffect(() => () => {
    if (interactionExpressionTimeoutRef.current) {
      window.clearTimeout(interactionExpressionTimeoutRef.current);
    }
  }, []);

  useEffect(() => {
    if (!rewardBurst) return undefined;

    const timeoutId = window.setTimeout(() => {
      setRewardBurst(null);
    }, 2600);

    return () => window.clearTimeout(timeoutId);
  }, [rewardBurst]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    setActiveQuizSession(readActiveQuizPomodoroSession(quizSessionUserKey));
    const pendingReward = readPendingBuddyReward();
    if (!pendingReward) return;

    clearPendingBuddyReward();
    markCompanionInteraction();
    setDemoStats((current) => applyStatDelta(current, { focus: 4, motivation: pendingReward.joyDelta }));
    playBuddyReward(pendingReward.rewardAction, pendingReward.source);
    setCompanionLine({
      cta: "Tiếp tục quest nhỏ",
      source: "Break reward",
      text: pendingReward.message,
      tone: "celebrate",
    });
  }, [quizSessionUserKey]);

  useEffect(() => {
    const syncQuizSession = () => setActiveQuizSession(readActiveQuizPomodoroSession(quizSessionUserKey));

    syncQuizSession();
    window.addEventListener(QUIZ_POMODORO_SESSION_UPDATED_EVENT, syncQuizSession);
    window.addEventListener("storage", syncQuizSession);

    return () => {
      window.removeEventListener(QUIZ_POMODORO_SESSION_UPDATED_EVENT, syncQuizSession);
      window.removeEventListener("storage", syncQuizSession);
    };
  }, [location.key, quizSessionUserKey]);

  useEffect(() => {
    if (isPomodoroBreakMode) {
      setCompanionLine({
        cta: "Nghỉ rồi quay lại quiz",
        source: "Pomodoro break",
        text: "Timer break đang chạy rồi. Bạn có thể chơi với mình một chút rồi quay lại quiz đúng chỗ đang làm dở.",
        tone: "gentle",
      });
      return;
    }

    if (!isQuizLocked) return;
    setCompanionLine({
      cta: "Bật Pomodoro break",
      source: "Quiz lock",
      text: "Bạn đang làm quiz đó. Muốn vào room chơi với Buddy thì bật Pomodoro break từ trang quiz nhé.",
      tone: "care",
    });
  }, [isPomodoroBreakMode, isQuizLocked]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      if (Date.now() - lastCompanionInteractionAt < 18000) return;
      setDemoStats((current) => applyStatDelta(current, { motivation: -3 }));
      setCompanionLine({
        cta: "Quay lại focus",
        source: "Idle nudge",
        text: "Mình vẫn ở đây nè. Làm một quest cực ngắn thôi, xong mình sẽ vui lên liền.",
        tone: "care",
      });
    }, 19000);

    return () => window.clearTimeout(timeoutId);
  }, [lastCompanionInteractionAt]);

  useEffect(() => {
    if (breakReturnHintShown || unlockedRewards.length === 0) return undefined;

    const timeoutId = window.setTimeout(() => {
      setBreakReturnHintShown(true);
      setCompanionLine({
        cta: "Trở lại focus",
        source: "Sau break",
        text: "Break xong mình gọi nhẹ thôi: quay lại focus một vòng nhỏ, mình sẽ thử reaction tiếp theo.",
        tone: "care",
      });
    }, 9000);

    return () => window.clearTimeout(timeoutId);
  }, [breakReturnHintShown, unlockedRewards.length]);

  const renderBuddyCompanionSystems = () => (
    <>
      <div className="space-y-3">
        <div className="flex flex-wrap gap-2">
          <div className="rounded-full border border-border/70 bg-card/88 px-3 py-2 text-xs font-black text-foreground">
            Lv. <span className="tabular-nums">{displayBuddyStats.level}</span>
          </div>
          <div className="rounded-full border border-border/70 bg-card/88 px-3 py-2 text-xs font-black text-foreground">
            <span className="tabular-nums">{displayBuddyStats.xp}/{displayBuddyStats.nextLevelXp}</span> XP
          </div>
        </div>

        <div className="h-2 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-gradient-to-r from-primary to-accent"
            style={{ width: `${Math.min(100, Math.round((displayBuddyStats.xp / Math.max(displayBuddyStats.nextLevelXp, 1)) * 100))}%` }}
          />
        </div>

        <div className="grid gap-2 min-[420px]:grid-cols-3">
          {[
            { icon: Zap, key: "energy", label: t("buddy.stats.energy"), value: demoStats.energy },
            { icon: BadgeCheck, key: "focus", label: t("buddy.stats.focus"), value: demoStats.focus },
            { icon: Flame, key: "motivation", label: t("buddy.stats.motivation"), value: demoStats.motivation },
          ].map((item) => (
            <div className="min-w-0 rounded-2xl border border-border/70 bg-card/88 px-3 py-3" key={item.key}>
              <div className="flex items-center justify-between gap-2">
                <span className="min-w-0 inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-[0.12em] text-muted-foreground">
                  <item.icon size={13} />
                  <span className="truncate">{item.label}</span>
                </span>
                <span className="shrink-0 text-xs font-black tabular-nums text-foreground">{item.value}</span>
              </div>
              <input
                className="mt-2 h-1.5 w-full cursor-not-allowed accent-violet-500 opacity-70"
                disabled
                max="100"
                min="0"
                type="range"
                value={item.value}
              />
            </div>
          ))}
        </div>
      </div>


    </>
  );



  if (isFullScreen) {
    if (viewMode === "3d" && activeEquippedModel) {
      return (
        <div className="buddy-room-scene fixed inset-0 z-[100] h-[100dvh] w-screen overflow-hidden bg-slate-950">
          <button
            className="absolute top-4 right-4 z-[110] rounded-xl border border-border bg-card p-2 text-muted-foreground shadow-md hover:text-foreground"
            onClick={() => setIsFullScreen(false)}
          >
            <Shrink size={20} />
          </button>

        <div className="absolute inset-0 w-full">
          <div className={`pointer-events-none absolute top-4 z-20 w-[min(62vw,230px)] sm:w-[min(52vw,260px)] md:w-[min(88%,390px)] transition-all duration-300 ease-out ${buddyVoiceSide === "right" ? "right-3 sm:right-4 md:left-6 md:right-auto" : "left-3 sm:left-4 md:left-6"} ${!isFullScreenNewsHidden ? "md:max-w-[calc(68%-40px)]" : ""}`}>
            <div className="relative">
              {renderDraggableBuddyVoiceCard("fullscreen", "w-full")}
            </div>
          </div>
          <BuddyRoomInteractiveScene
            backgroundImage={roomBackgroundImage}
            buddy={activeBuddy}
            buddyTextCue={buddyTextActionCue}
            cameraOffsetLeft={!isFullScreenNewsHidden}
            equippedModel={activeEquippedModel}
            externalAction={buddy3DReactionCue as any}
            onSceneReady={() => handleBuddySceneReady(activeRenderToken)}
            onSceneStateChange={(sceneState) => handleBuddySceneStateChange(activeRenderToken, sceneState)}
            sceneClassName="!h-full !w-full !rounded-none !border-none"
            sceneKey={activeRoomRenderKey}
            showQuickActions={false}
            vrmUrl={activeEquippedModel?.vrmUrl ?? "/vrm-models/vita.vrm"}
          />
          </div>

          {isFullScreenNewsHidden ? (
            <button
              className="absolute right-8 top-20 z-50 inline-flex items-center gap-2 rounded-2xl border border-border/80 bg-card/90 p-3 text-sm font-black text-foreground shadow-lg backdrop-blur hover:bg-muted"
              onClick={() => setIsFullScreenNewsHidden(false)}
              type="button"
            >
              <BookOpenCheck size={18} />
              <span className="font-black">
                {t("buddyRoom.openNewsQuest", "Mở News / Quest")}
              </span>
            </button>
          ) : (
            <aside className="room-news-panel custom-scrollbar">
              <div className="mb-4 flex justify-end">
                <button
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-slate-200/50 text-slate-600 transition hover:bg-slate-300/80 hover:text-slate-900"
                  onClick={() => setIsFullScreenNewsHidden(true)}
                  type="button"
                >
                  <X size={16} />
                </button>
              </div>
              <BreakQuestJourneyPanel
                activeArticle={activeBreakArticle}
                activeStage={breakFlowStage}
                errorMessage={breakQuestError}
                isLoading={isBreakQuestLoading}
                onOpenNewsQuest={() => {}}
                onRestart={handleCloseBreakQuest}
                onRevealQuiz={() => setBreakFlowStage("quiz")}
                onRevealVocab={() => setBreakFlowStage("vocab")}
                onSelectAnswer={handleAnswerSelect}
                onSubmitQuiz={handleSubmitBreakQuest}
                quest={generatedBreakQuest}
                quizResult={breakQuestResult}
                selectedAnswers={breakQuestAnswers}
              />
              {!generatedBreakQuest && !isBreakQuestLoading && (
                <BuddyNewsfeedPanel
                  feedItems={owner2Experience.feedItems}
                  feedState={owner2Experience.feedState}
                  maxItems={owner2Experience.newsfeedLayout.maxItems}
                  note={owner2Experience.newsfeedLayout.note}
                  onQuestAction={handleNewsfeedQuestAction}
                />
              )}
            </aside>
          )}
        </div>
      );
    }

    return (
      <div className={`buddy-room-scene fixed inset-0 z-[100] h-[100dvh] w-screen overflow-hidden bg-background/95 backdrop-blur-xl ${chasamRoomTheme.backgroundClass}`}>
        <button
          className="absolute top-4 right-4 z-[110] rounded-xl border border-border bg-card p-2 text-muted-foreground shadow-md hover:text-foreground"
          onClick={() => setIsFullScreen(false)}
        >
          <Shrink size={20} />
        </button>

        <div className={`absolute inset-0 ${chasamRoomTheme.overlayClass}`} />
        {roomBackgroundImage ? (
          <img
            alt={t("buddy.room.backgroundAlt", { name: activeBuddy.name })}
            className="absolute inset-0 h-full w-full object-cover"
            src={roomBackgroundImage}
          />
        ) : null}
        <div className={`absolute bottom-[11%] left-1/2 h-24 w-[58%] -translate-x-1/2 rounded-full blur-2xl ${chasamRoomTheme.floorClass}`} />
        <div className="absolute inset-x-0 bottom-0 h-[15vh] bg-gradient-to-t from-white/18 via-white/6 to-transparent" />

        <div className={`pointer-events-none absolute inset-x-3 top-3 z-20 flex sm:inset-x-4 sm:top-4 lg:inset-x-8 lg:top-6 ${buddyVoiceSide === "right" ? "justify-end" : "justify-start"}`}>
          {renderDraggableBuddyVoiceCard("fullscreen", "w-[min(76vw,220px)] sm:w-[min(52vw,280px)] lg:w-[320px]")}
        </div>

        <div className={`buddy-character ${isFullScreenNewsHidden ? "buddy-character--break" : "buddy-character--post-break"}`}>
          <motion.div 
             animate={rewardAnimation}
             className={`relative z-10 mx-auto w-full max-w-[980px] outline-none cursor-pointer`}
             onClick={handleBuddyTap}
          >
            <Live2DBuddyCanvas
              className="h-[400px] w-full md:h-[600px] lg:h-[800px]"
              enableMotion={activeBuddy.id === "chasam"}
              expressionId={activeExpressionId}
              fallbackImage={activeBuddy.id === "chasam" ? activeChasamSkin.image : activeBuddy.fallbackImage}
              key={activeRoomRenderKey}
              layout={fullscreenLive2DLayout}
              modelLabel={activeBuddy.name}
              modelUrl={live2dModelUrl ?? activeChasamSkin.modelUrl}
              motionIndex={activeMotion.index}
              motionNonce={motionNonce}
            />
          </motion.div>
        </div>

        {isFullScreenNewsHidden ? (
          <button
            className="absolute right-8 top-20 z-50 inline-flex items-center gap-2 rounded-2xl border border-border/80 bg-card/90 p-3 text-sm font-black text-foreground shadow-lg backdrop-blur hover:bg-muted"
            onClick={() => setIsFullScreenNewsHidden(false)}
            type="button"
          >
            <BookOpenCheck size={18} />
            Mở News / Quest
          </button>
        ) : (
          <aside className="room-news-panel custom-scrollbar">
            <div className="mb-4 flex justify-end">
              <button
                className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-slate-200/50 text-slate-600 transition hover:bg-slate-300/80 hover:text-slate-900"
                onClick={() => setIsFullScreenNewsHidden(true)}
                type="button"
              >
                <X size={16} />
              </button>
            </div>
            <BreakQuestJourneyPanel
              activeArticle={activeBreakArticle}
              activeStage={breakFlowStage}
              errorMessage={breakQuestError}
              isLoading={isBreakQuestLoading}
              onOpenNewsQuest={() => {}}
              onRestart={handleCloseBreakQuest}
              onRevealQuiz={() => setBreakFlowStage("quiz")}
              onRevealVocab={() => setBreakFlowStage("vocab")}
              onSelectAnswer={handleAnswerSelect}
              onSubmitQuiz={handleSubmitBreakQuest}
              quest={generatedBreakQuest}
              quizResult={breakQuestResult}
              selectedAnswers={breakQuestAnswers}
            />
            {!generatedBreakQuest && !isBreakQuestLoading && (
              <BuddyNewsfeedPanel
                feedItems={owner2Experience.feedItems}
                feedState={owner2Experience.feedState}
                maxItems={owner2Experience.newsfeedLayout.maxItems}
                note={owner2Experience.newsfeedLayout.note}
                onQuestAction={handleNewsfeedQuestAction}
              />
            )}
          </aside>
        )}
      </div>
    );
  }

  const isFullScreenClass = "min-w-0 overflow-hidden rounded-[2rem] border border-border/80 bg-card/72 p-4 text-card-foreground shadow-[0_28px_90px_rgba(15,23,42,0.12)] backdrop-blur md:p-6 relative";

  if (isLockedUntilFirstQuiz) {
    return (
      <div className="mx-auto max-w-screen-2xl space-y-6" data-onboarding="buddy-room-page">
        <section className="mx-auto max-w-3xl rounded-[1.5rem] border border-border/70 bg-card/92 p-8 text-center text-card-foreground shadow-soft backdrop-blur">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-primary/10 text-primary">
            <Trophy size={24} />
          </div>
          <p className="mt-4 text-xs font-black uppercase tracking-[0.14em] text-muted-foreground">{t("layout.lockedTitle")}</p>
          <h1 className="mt-2 text-3xl font-black text-foreground">{t("layout.lockedHeading", { label: t("nav.buddyRoom") })}</h1>
          <p className="mx-auto mt-3 max-w-xl text-sm font-semibold leading-6 text-muted-foreground">{t("layout.lockedMessage")}</p>
          <Link className="primary-button mt-6 justify-center" to="/quiz">
            {t("layout.lockedCta")}
          </Link>
        </section>
      </div>
    );
  }

  if (isQuizLocked) {
    return (
      <div className="mx-auto max-w-screen-2xl space-y-6" data-onboarding="buddy-room-page">
        <section className="mx-auto max-w-3xl rounded-[1.5rem] border border-border/70 bg-card/92 p-8 text-center text-card-foreground shadow-soft backdrop-blur">
          <p className="text-xs font-black uppercase tracking-[0.14em] text-primary/80">{t("buddy.room.quizOpenBadge")}</p>
          <h1 className="mt-3 text-3xl font-black text-foreground">{t("buddy.room.quizLockedTitle")}</h1>
          <p className="mx-auto mt-3 max-w-xl text-sm font-semibold leading-6 text-muted-foreground">
            {t("buddy.room.quizLockedDescription")}
          </p>
          <Link className="primary-button mt-6 justify-center" to="/quiz">
            {t("buddy.room.backToQuiz")}
          </Link>
        </section>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-screen-2xl space-y-6" data-onboarding="buddy-room-page">
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px] xl:items-start">
        <section className={isFullScreenClass}>
          <div className="flex flex-col flex-1 min-w-0">
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
              {viewMode === "2d" && (
                <div className="min-w-0">
                  <p className="soft-chip">{t("buddy.room.aiMentorChip")}</p>
                  <h1 className="mt-3 text-3xl font-black text-foreground md:text-4xl">
                    {activeBuddy.name}
                  </h1>
                </div>
              )}
            </div>

            {loadingMode === "3d" && viewMode === "2d" ? (
              <div className="mb-4 rounded-2xl border border-primary/20 bg-primary/8 px-4 py-3 text-sm font-semibold text-foreground/80">
                {t("buddy.room.loading3d")}
              </div>
            ) : null}

            {modeLoadError ? (
              <div className="mb-4 rounded-2xl border border-amber-400/30 bg-amber-500/10 px-4 py-3 text-sm font-semibold text-foreground/80">
                {modeLoadError}
              </div>
            ) : null}

            {viewMode === "3d" && activeEquippedModel ? (
            <div className="space-y-4">
              <div className="relative">
                {renderBuddyVoiceBubble(buddyVoiceSide)}
                <Suspense fallback={buddyRoomFallback}>
                  <BuddyRoom
                    backgroundImage={roomBackgroundImage}
                    buddy={activeBuddy}
                    equippedModel={activeEquippedModel}
                    externalAction={buddy3DReactionCue as any}
                    key={activeRoomRenderKey}
                    onSceneReady={() => handleBuddySceneReady(activeRenderToken)}
                    onSceneStateChange={(sceneState) => handleBuddySceneStateChange(activeRenderToken, sceneState)}
                    sceneControls={null}
                    showStatusPanel={false}
                    topOverlay={renderBuddySceneTopOverlay(buddyVoiceSide) as any}
                    userProgress={{
                      coins: userStats?.coins,
                      level: userStats?.level ?? activeBuddy.level,
                      ownedModelIds: activeEquippedModel ? [activeEquippedModel.id] : [],
                      quizCompleted: userStats?.quizCompleted,
                      streak: userStats?.streak,
                    }}
                    buddyTextCue={buddyTextActionCue as any}
                    vrmUrl={activeEquippedModel.vrmUrl ?? "/vrm-models/vita.vrm"}
                  />
                </Suspense>
              </div>
            </div>
          ) : isLive2DBuddy ? (
            <div className="space-y-4">
              <div className={`relative overflow-hidden rounded-[1.95rem] border border-border/70 shadow-[0_24px_70px_rgba(15,23,42,0.10)] ${chasamRoomTheme.backgroundClass}`}>
                {roomBackgroundImage ? (
                  <img
                    alt={t("buddy.room.backgroundAlt", { name: activeBuddy.name })}
                    className="absolute inset-0 h-full w-full object-cover"
                    src={roomBackgroundImage}
                  />
                ) : null}
                <div className={`absolute inset-0 ${chasamRoomTheme.overlayClass}`} />
                <div className={`absolute bottom-[11%] left-1/2 h-24 w-[58%] -translate-x-1/2 rounded-full blur-2xl ${chasamRoomTheme.floorClass}`} />
                <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-white/18 via-white/6 to-transparent" />

                <div className="relative z-10 flex min-h-[460px] flex-col px-4 pb-4 pt-4 md:min-h-[620px] md:px-6 md:pb-5 md:pt-5">
                  {renderBuddyVoiceInset(buddyVoiceSide, "mb-3")}
                  <div className="absolute right-5 top-5 z-20">{renderSceneActionTray()}</div>
                  <div className="mt-auto">
                    {renderBuddyVoiceBubble(buddyVoiceSide)}

                    <motion.div
                      animate={rewardAnimation}
                      className={`relative z-10 mx-auto w-full max-w-[980px] outline-none ${isQuizLocked ? "cursor-not-allowed" : "cursor-pointer"}`}
                      data-onboarding="buddy-room-action"
                      onClick={handleBuddyTap}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          handleBuddyTap();
                        }
                      }}
                      role="button"
                      tabIndex={isQuizLocked ? -1 : 0}
                      transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
                    >
                      <Live2DBuddyCanvas
                        className="h-[340px] w-full md:h-[500px]"
                        enableMotion={activeBuddy.id === "chasam"}
                        expressionId={activeExpressionId}
                        fallbackImage={activeBuddy.id === "chasam" ? activeChasamSkin.image : activeBuddy.fallbackImage}
                        key={activeRoomRenderKey}
                        layout={inlineLive2DLayout}
                        modelLabel={activeBuddy.name}
                        modelUrl={live2dModelUrl ?? activeChasamSkin.modelUrl}
                        motionIndex={activeMotion.index}
                        motionNonce={motionNonce}
                      />
                    </motion.div>
                  </div>

                  <AnimatePresence>
                    {rewardBurst ? (
                      <motion.div
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        className="pointer-events-none absolute inset-0 z-30 overflow-hidden"
                        exit={{ opacity: 0, scale: 1.08, y: -16 }}
                        initial={{ opacity: 0, scale: 0.94, y: 14 }}
                        key={rewardBurst.id}
                        transition={{ duration: 0.36 }}
                      >
                        <div className="absolute left-1/2 top-[23%] -translate-x-1/2 rounded-full border border-white/70 bg-white/90 px-4 py-2 text-sm font-black text-slate-900 shadow-[0_18px_45px_rgba(15,23,42,0.18)]">
                          {t("buddy.room.rewardUnlocked", { label: rewardBurst.label })}
                        </div>
                        {Array.from({ length: rewardBurst.action === "stars" ? 24 : 16 }).map((_, index) => (
                          <motion.span
                            animate={{ opacity: [0, 1, 0], scale: [0.6, 1.2, 0.7], y: [0, -44 - (index % 4) * 8] }}
                            className="absolute rounded-full bg-amber-300 shadow-[0_0_18px_rgba(251,191,36,0.75)]"
                            initial={{ opacity: 0, scale: 0.5, y: 0 }}
                            key={index}
                            style={{
                              height: 6 + (index % 3) * 3,
                              left: `${18 + ((index * 31) % 66)}%`,
                              top: `${24 + ((index * 23) % 58)}%`,
                              width: 6 + (index % 3) * 3,
                            }}
                            transition={{ delay: (index % 7) * 0.055, duration: 1.25, repeat: 1 }}
                          />
                        ))}
                      </motion.div>
                    ) : null}
                  </AnimatePresence>

                  {unlockedRewards.length > 0 ? (
                    <div className="absolute bottom-5 right-5 z-20 flex max-w-[46%] flex-wrap justify-end gap-2">
                      {unlockedRewards.slice(0, 3).map((reward) => {
                        const RewardIcon = rewardActionMeta[reward.action].icon;
                        return (
                          <div
                            className="grid h-12 w-12 place-items-center rounded-2xl border border-white/70 bg-white/86 text-amber-700 shadow-[0_12px_32px_rgba(15,23,42,0.15)] backdrop-blur"
                            key={reward.id}
                            title={`${reward.label}: ${reward.detail}`}
                          >
                            <RewardIcon size={20} />
                          </div>
                        );
                      })}
                    </div>
                  ) : null}
                </div>

                {isSkinTrayOpen ? (
                  <div className="absolute inset-x-5 bottom-5 z-30 rounded-[1.75rem] border border-border bg-card/95 p-4 shadow-[0_20px_60px_rgba(15,23,42,0.18)] backdrop-blur-xl">
                    <div className="flex items-center justify-between gap-3 border-b border-border pb-3">
                      <div>
                        <p className="text-xs font-black uppercase tracking-[0.14em] text-muted-foreground">{t("buddy.room.skinCloset")}</p>
                        <h2 className="mt-1 text-lg font-black text-foreground">{t("buddy.room.chooseSkin")}</h2>
                      </div>
                      <button className="rounded-full bg-muted p-2 text-muted-foreground transition hover:text-foreground" onClick={() => setIsSkinTrayOpen(false)} type="button">
                        <X size={16} />
                      </button>
                    </div>

                    <div className="mt-4 grid gap-3 md:grid-cols-2">
                      {chasamSkinsLocalized.map((skin) => {
                        const active = skin.id === activeChasamSkin.id;
                        return (
                          <button
                            className={`flex w-full items-center gap-3 rounded-[1.35rem] border p-3 text-left transition ${
                              active ? "border-primary bg-primary/10 shadow-sm" : "border-border bg-card hover:bg-muted"
                            }`}
                            key={skin.id}
                            onClick={() => {
                              handleSkinSelect(skin);
                            }}
                            type="button"
                          >
                            <img alt={skin.label} className="h-16 w-16 rounded-2xl border border-border bg-card object-cover object-top" src={skin.image} />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <p className="font-black text-foreground">{skin.label}</p>
                                <span className="rounded-full bg-muted px-2.5 py-1 text-[10px] font-black uppercase tracking-[0.12em] text-muted-foreground">{skin.chip}</span>
                              </div>
                              <p className="mt-1 text-sm leading-6 text-muted-foreground">{skin.description}</p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="relative overflow-hidden rounded-[1.85rem] border border-border/70 bg-[radial-gradient(circle_at_top,rgba(248,250,252,0.96),rgba(241,245,249,0.88)_44%,rgba(255,255,255,0.98)_100%)] p-4 shadow-inner backdrop-blur md:p-5">
                <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(255,255,255,0.08),rgba(15,23,42,0.08))]" />
                <div className="relative z-10 flex min-h-[460px] flex-col">
                  {renderBuddyVoiceInset(buddyVoiceSide, "px-1 pb-3")}
                  <div className="absolute right-5 top-5 z-20">{renderSceneActionTray()}</div>
                  <div className="mt-auto">
                    {renderBuddyVoiceBubble(buddyVoiceSide, "top-4 md:top-6")}
                    <Buddy3DStage
                      accent={activeBuddy.accent as any}
                      className="border-border/70 bg-card/40 shadow-none"
                      fallbackEmoji={activeBuddy.emoji}
                      fallbackImage={activeBuddy.fallbackImage}
                      gradient={activeBuddy.gradient}
                      mood={activeBuddy.mood as any}
                      selected
                      stageVariant="room"
                      variant={activeBuddy.id as any}
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

            <section className="mt-4 rounded-[1.35rem] border border-border/70 bg-card/90 p-3.5 shadow-soft md:p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-black text-foreground">{t("buddy.room.statsTitle")}</h2>
                <span className="rounded-full border border-border/70 bg-card/88 px-3 py-1.5 text-[11px] font-black text-muted-foreground">
                  <span className="tabular-nums text-foreground">{displayBuddyStats.xp}/{displayBuddyStats.nextLevelXp}</span> XP
                </span>
              </div>
              <div className="mt-3">{renderBuddyCompanionSystems()}</div>
            </section>

          </div>
        </section>

        <div className="space-y-4">
          {isChasam2D ? (
            <CollapsibleDetails
              defaultOpen={false}
              description={t("buddy.room.appearanceDescription")}
              title={t("buddy.room.appearanceTitle")}
            >
              <div className="flex flex-wrap gap-2">
                {(Object.keys(chasamRoomThemes) as BuddyRoomBackgroundId[]).map((backgroundId) => {
                  const option = roomThemeLabels[backgroundId];
                  const active = sharedRoomThemeId === backgroundId;
                  return (
                    <button
                      className={`rounded-full px-3 py-2 text-xs font-black uppercase tracking-[0.12em] transition ${
                        active
                          ? "bg-primary text-primary-foreground shadow-sm"
                          : "bg-muted text-muted-foreground hover:bg-accent hover:text-foreground"
                      }`}
                      key={backgroundId}
                      onClick={() => {
                        setBackgroundId(backgroundId);
                        selectBackground(themeBackgroundFallbackIds[backgroundId]);
                      }}
                      type="button"
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </CollapsibleDetails>
          ) : null}

          {mode === "authenticated" ? (
            isStudyReminderUIHidden ? (
              <div className="flex justify-end">
                <button
                    className="rounded-xl border border-border/80 bg-card/90 px-3 py-2 text-xs font-black text-muted-foreground shadow-sm transition hover:bg-muted hover:text-foreground"
                  onClick={() => setIsStudyReminderUIHidden(false)}
                  type="button"
                >
                  {t("buddy.room.showReminders")}
                </button>
              </div>
            ) : (
              <CollapsibleDetails
                defaultOpen={false}
                description={t("buddy.room.reminderGuestHint")}
                title={t("buddy.room.reminderLabel")}
              >
                <div className="mb-3 flex justify-end">
                  <button
                    className="rounded-xl border border-border/80 bg-card/90 px-3 py-2 text-xs font-black text-muted-foreground shadow-sm transition hover:bg-muted hover:text-foreground"
                    onClick={() => setIsStudyReminderUIHidden(true)}
                    type="button"
                  >
                    {t("buddy.room.hideReminders")}
                  </button>
                </div>
                <div className="space-y-3">
                  <NotificationPermissionCard />
                  <StudyReminderSettings />
                </div>
              </CollapsibleDetails>
            )
          ) : (
            <section className="rounded-xl border border-border bg-card p-4 shadow-sm">
              <p className="text-xs font-black uppercase tracking-[0.12em] text-muted-foreground">{t("buddy.room.reminderLabel")}</p>
              <p className="mt-2 text-sm font-semibold leading-6 text-muted-foreground">
                {t("buddy.room.reminderGuestHint")}
              </p>
              <Link className="secondary-button mt-3 rounded-xl px-4 py-2 text-sm" to="/auth">
                {t("auth.login")}
              </Link>
            </section>
          )}

          {isPomodoroBreakMode ? (
            <BuddyBreakModePanel
              breakDurationSeconds={activeBreakDurationSeconds}
              initialSecondsLeft={activeBreakSecondsLeft}
              isPaused={Boolean(activeQuizSession?.isBreakPaused)}
              onBreakComplete={returnToQuiz}
              onPauseBreak={handlePauseBreak}
              onResetBreak={handleResetBreak}
              onReturnNow={returnToQuiz}
              onResumeBreak={handleResumeBreak}
            />
          ) : null}
        </div>
      </div>
    </div>
  );
}
