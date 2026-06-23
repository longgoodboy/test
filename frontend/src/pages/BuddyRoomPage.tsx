import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  BadgeCheck,
  BookOpenCheck,
  Brain,
  Flame,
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
import { Suspense, lazy, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { BuddyBreakModePanel } from "../components/buddy/BuddyBreakModePanel";
import { BuddyNewsfeedPanel } from "../components/buddy/BuddyNewsfeedPanel";
import { Buddy3DStage } from "../components/buddy/Buddy3DStage";
import { MiniQuizPanel } from "../components/buddy/MiniQuizPanel";
import { clearPendingBuddyReward, readPendingBuddyReward } from "../components/buddy/buddyRewardBridge";
import {
  QUIZ_POMODORO_SESSION_UPDATED_EVENT,
  patchActiveQuizPomodoroSession,
  readActiveQuizPomodoroSession,
} from "../components/buddy/quizPomodoroBridge";
import { BuddyRoom } from "../components/buddy/BuddyRoom";
import { analyzeBuddyText } from "../components/buddy/actions/buddyActionResolver";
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
import { apiClient } from "../services/apiClient";
import { applyBuddyReward } from "../services/buddiesApi";
import { USER_STATS_UPDATED_EVENT } from "../services/userStatsEvents";
import type { ApiUser, QuizAttempt, BreakQuest, BreakQuestResult } from "../services/types";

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
] as const;

const chasamMotions = [
  { id: "taiki", index: 1 },
  { id: "gsku", index: 0 },
] as const;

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

function clampStat(value: number) {
  return Math.max(0, Math.min(100, value));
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
  const { activeBuddy, refreshBuddyData } = useActiveBuddy();
  const {
    activeEquippedModel,
    disableBuddy3D,
    enableBuddy3D,
    equippedModel,
    isBuddy3DEnabled,
    selectedBackground,
  } = useCompanionModelStore();
  const { preferences, setBackgroundId, setChasamSkinId } = useBuddyRoomPreferences();
  const [activeExpressionId, setActiveExpressionId] = useState("regoff");
  const [activeMotionId, setActiveMotionId] = useState<(typeof chasamMotions)[number]["id"]>("taiki");
  const [motionNonce, setMotionNonce] = useState(0);
  const [isSkinTrayOpen, setIsSkinTrayOpen] = useState(false);
  const [demoStats, setDemoStats] = useState<DemoBuddyStats>({
    energy: clampStat(activeBuddy.energy ?? 76),
    focus: clampStat(activeBuddy.focus ?? 68),
    motivation: clampStat(activeBuddy.motivation ?? 84),
  });
  const userStatsCacheKey = getUserStatsCacheKey(user?.id);
  const [userStats, setUserStats] = useState<ApiUser | null>(() => (mode === "authenticated" ? readCachedJson<ApiUser>(userStatsCacheKey) : null));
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
  const [activeQuizSession, setActiveQuizSession] = useState(() => readActiveQuizPomodoroSession());
  const [isFullScreenNewsHidden, setIsFullScreenNewsHidden] = useState(false);
  const [isStudyReminderUIHidden, setIsStudyReminderUIHidden] = useState(() => {
    if (typeof window === "undefined") return false;
    return window.localStorage.getItem(STUDY_REMINDER_UI_HIDDEN_KEY) === "true";
  });
  const rewardSequenceRef = useRef(0);
  const motivationalQueueRef = useRef<string[]>([]);
  const lastShownMotivationalLineRef = useRef<string | null>(null);
  const motivationalLinesRequestInFlightRef = useRef(false);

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
    hasEquippedRewardSkin: preferences.chasamSkinId === "maneki",
    mood: activeBuddy.mood,
    motivation: demoStats.motivation,
  });

  const activeMotion = chasamMotions.find((motion) => motion.id === activeMotionId) ?? chasamMotions[0];

  const isUsingBuddy3D = Boolean(activeEquippedModel);
  const selectedModelType: "2d" | "3d" = isUsingBuddy3D ? "3d" : "2d";
  const hasSavedBuddy3D = Boolean(equippedModel);
  const isChasam2D = activeBuddy.id === owner2PrimaryBuddy2DContract.buddyId && selectedModelType === "2d";
  const roomBackgroundImage = selectedBackground?.imageUrl ?? "";
  const chasamRoomTheme = chasamRoomThemes[preferences.backgroundId] ?? chasamRoomThemes.cozy;
  const contractState = owner2PrimaryBuddy2DContract.states[isChasam2D ? derived2DStateKey : owner2Experience.resolvedStateKey];
  const rewardAnimation = useMemo(() => resolveBuddyReactionAnimation(rewardBurst?.action), [rewardBurst?.action]);
  const buddy3DReactionCue = useMemo(
    () => resolveBuddy3DReactionCue(rewardBurst?.action, rewardBurst?.id),
    [rewardBurst?.action, rewardBurst?.id],
  );
  const routeState = (location.state as { mode?: string; returnTo?: string } | null) ?? null;
  const isPomodoroBreakMode = Boolean(activeQuizSession?.isOnBreak);
  const isQuizLocked = Boolean(activeQuizSession) && !isPomodoroBreakMode;
  const isLockedUntilFirstQuiz = mode === "authenticated" && !isPomodoroBreakMode && (userStats?.quizCompleted ?? 0) <= 0;
  const displayUserStats = {
    coins: userStats?.coins ?? 0,
    level: userStats?.level ?? activeBuddy.level,
    nextLevelXp: userStats?.nextLevelXp ?? activeBuddy.nextLevelXp,
    xp: userStats?.xp ?? activeBuddy.xp,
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
  const buddyVoiceAnchorX = isChasam2D ? chasamRoomTheme.layout.x : 0.5;
  const buddyVoiceSide: "left" | "right" =
    buddyVoiceAnchorX >= 0.56 ? "left" : buddyVoiceAnchorX <= 0.44 ? "right" : selectedModelType === "3d" ? "right" : "left";

  const renderBuddyVoiceCard = (className = "") => (
    <div
      className={`relative rounded-[1.25rem] border border-white/65 bg-white/88 px-4 py-3 text-slate-900 shadow-[0_16px_36px_rgba(15,23,42,0.12)] backdrop-blur-md dark:border-white/12 dark:bg-[linear-gradient(180deg,rgba(15,23,42,0.92),rgba(10,18,34,0.96))] dark:text-slate-50 dark:shadow-[0_20px_44px_rgba(2,6,23,0.34)] ${className}`}
    >
      <div className="flex items-center gap-2 text-[11px] font-black uppercase tracking-[0.12em] text-slate-500 dark:text-slate-300">
        <Sparkles size={12} /> buddy voice
      </div>
      <p className="mt-2 text-sm font-semibold leading-5 text-slate-800 dark:text-slate-50 md:text-[14px]">{buddyVoiceText}</p>
      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        <span className="rounded-full bg-slate-900/10 px-2 py-1 text-[10px] font-black uppercase tracking-[0.12em] text-slate-600 dark:bg-white/10 dark:text-slate-200">
          {buddyVoiceSource}
        </span>
        <span className="rounded-full bg-slate-900/10 px-2 py-1 text-[10px] font-black uppercase tracking-[0.12em] text-slate-600 dark:bg-white/10 dark:text-slate-200">
          joy: {demoStats.motivation}
        </span>
      </div>
    </div>
  );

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
          className={`pointer-events-none mb-3 flex md:hidden ${
            side === "right" ? "justify-end" : "justify-start"
          } ${options?.mobileClassName ?? ""}`}
        >
          {renderBuddyVoiceCard("w-[min(74vw,220px)] px-3 py-2.5 shadow-[0_12px_28px_rgba(15,23,42,0.18)]")}
        </div>
      ) : null}

      <div
        className={`pointer-events-none ${options?.desktopOnly ? "hidden md:block" : "hidden md:block"} absolute top-4 z-20 w-[min(56vw,280px)] md:top-6 md:w-[300px] ${
          side === "right"
            ? "right-3 sm:right-4 md:right-6"
            : "left-3 sm:left-4 md:left-6"
        } ${className}`}
      >
        <div className="relative">
          {renderBuddyVoiceCard()}
          <div
            className={`absolute top-full h-3.5 w-3.5 -translate-y-2 rotate-45 border-b border-r border-white/65 bg-white/88 dark:border-white/12 dark:bg-[rgba(10,18,34,0.96)] ${
              side === "right" ? "right-8" : "left-8"
            }`}
          />
        </div>
      </div>
    </>
  );

  useEffect(() => {
    window.localStorage.setItem(STUDY_REMINDER_UI_HIDDEN_KEY, String(isStudyReminderUIHidden));
  }, [isStudyReminderUIHidden]);

  useEffect(() => {
    if (mode !== "authenticated") {
      setUserStats(null);
      return undefined;
    }
    setUserStats(readCachedJson<ApiUser>(userStatsCacheKey));

    let cancelled = false;

    const refreshUserStats = async () => {
      try {
        const response = await apiClient.get<ApiUser>("/users/me/stats");
        if (cancelled) return;
        setUserStats(response.data);
        window.localStorage.setItem(getUserStatsCacheKey(response.data.id), JSON.stringify(response.data));
      } catch {
        if (cancelled) return;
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
  }, [mode, userStatsCacheKey]);

  const markCompanionInteraction = () => {
    setLastCompanionInteractionAt(Date.now());
    setBreakReturnHintShown(false);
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
      cta: currentLanguage === "en" ? "LLM note" : "Gợi ý từ LLM",
      source: "motivation",
      text: consumed.nextLine,
      tone: "focus",
    });
  };

  const playBuddyReward = (action: BuddyRewardAction, source: string) => {
    const rewardMeta = rewardActionMeta[action];
    const rewardId = Date.now() + rewardSequenceRef.current;
    rewardSequenceRef.current += 1;

    setActiveExpressionId(rewardMeta.expressionId);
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
      cta: "Bật Pomodoro break",
      source: "Quiz in progress",
      text: "Bạn đang làm quiz. Bật Pomodoro break trong trang quiz để vào đây chơi với Buddy nhé.",
      tone: "care",
    });
  };

  const returnToQuiz = async () => {
    try {
      const rewardResult = await applyBuddyReward({ activityType: "break_return" });
      await refreshBuddyData();
      setDemoStats({
        energy: clampStat(rewardResult.buddyStats.energy),
        focus: clampStat(rewardResult.buddyStats.focus),
        motivation: clampStat(rewardResult.buddyStats.joy),
      });
    } catch {
      // Let the break flow continue even if the lightweight return reward fails.
    }
    const nextSession = patchActiveQuizPomodoroSession({ breakEndsAt: undefined, isOnBreak: false });
    setActiveQuizSession(nextSession);
    navigate(routeState?.returnTo ?? nextSession?.returnTo ?? "/quiz", {
      state: { restoreQuizSession: true },
    });
  };

  const handleBreakMiniQuizComplete = async (attempt: QuizAttempt, elapsedSeconds: number) => {
    const accuracy = attempt.totalQuestions > 0 ? attempt.correctAnswers / attempt.totalQuestions : 0;
    const rewardAction: BuddyRewardAction = accuracy >= 1 ? "happyDance" : accuracy >= 0.67 ? "jump" : "stars";
    const timeBonus = elapsedSeconds <= 90 && accuracy >= 0.67 ? "Bạn làm mini quiz rất gọn gàng trong lúc break." : "Break này vừa đủ để lấy lại nhịp học.";

    markCompanionInteraction();
    try {
      const rewardResult = await applyBuddyReward({
        activityType: "mini_quiz",
        correctAnswers: attempt.correctAnswers,
        difficulty: attempt.totalQuestions >= 3 ? "intermediate" : "beginner",
        durationSeconds: elapsedSeconds,
        totalQuestions: attempt.totalQuestions,
      });
      await refreshBuddyData();
      setDemoStats({
        energy: clampStat(rewardResult.buddyStats.energy),
        focus: clampStat(rewardResult.buddyStats.focus),
        motivation: clampStat(rewardResult.buddyStats.joy),
      });
      setCompanionLine({
        cta: "Quay lại quiz khi sẵn sàng",
        source: "Mini quiz complete",
        text: `${timeBonus} ${rewardResult.reward.message}`,
        tone: "celebrate",
      });
    } catch {
      setCompanionLine({
        cta: "Quay lại quiz khi sẵn sàng",
        source: "Mini quiz complete",
        text: `${timeBonus} Buddy đã vui lên, nhưng reward backend chưa kịp lưu.`,
        tone: "celebrate",
      });
    }
    playBuddyReward(rewardAction, "Mini quiz");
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
    setCompanionLine({
      cta: "Buddy tapped",
      source: "interaction",
      text: "Bạn chạm mình rồi đó. Hãy mở Full Screen để nhận Break Quest nhé!",
      tone: "gentle",
    });
    setActiveExpressionId("niyari");
    setMotionNonce((value) => value + 1);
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
    if (!isChasam2D) return;
    const celebratory = ["praise", "celebrate", "surprised", "wave"].includes(buddyTextActionCue.actionIntent);
    setActiveExpressionId(celebratory ? "niyari" : contractState.expressionId);
    setActiveMotionId(celebratory ? "gsku" : contractState.motionId as (typeof chasamMotions)[number]["id"]);
    setMotionNonce((value) => value + 1);
  }, [buddyTextActionCue.actionIntent, buddyTextActionCue.nonce, contractState.expressionId, contractState.motionId, isChasam2D, preferences.chasamSkinId]);

  useEffect(() => {
    if (!isChasam2D) return;

    const timeoutId = window.setTimeout(() => {
      setActiveMotionId((currentMotionId) => {
        const nextMotion = pickNextChasamMotion(currentMotionId, derived2DStateKey);
        return nextMotion.id;
      });
      setMotionNonce((value) => value + 1);
    }, 3200 + Math.floor(Math.random() * 2200));

    return () => window.clearTimeout(timeoutId);
  }, [buddyTextActionCue.nonce, derived2DStateKey, isChasam2D, motionNonce]);

  useEffect(() => {
    if (!rewardBurst) return undefined;

    const timeoutId = window.setTimeout(() => {
      setRewardBurst(null);
    }, 2600);

    return () => window.clearTimeout(timeoutId);
  }, [rewardBurst]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    setActiveQuizSession(readActiveQuizPomodoroSession());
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
  }, []);

  useEffect(() => {
    const syncQuizSession = () => setActiveQuizSession(readActiveQuizPomodoroSession());

    syncQuizSession();
    window.addEventListener(QUIZ_POMODORO_SESSION_UPDATED_EVENT, syncQuizSession);
    window.addEventListener("storage", syncQuizSession);

    return () => {
      window.removeEventListener(QUIZ_POMODORO_SESSION_UPDATED_EVENT, syncQuizSession);
      window.removeEventListener("storage", syncQuizSession);
    };
  }, [location.key]);

  useEffect(() => {
    if (isPomodoroBreakMode) {
      setCompanionLine({
        cta: "Nghỉ rồi quay lại quiz",
        source: "Pomodoro break",
        text: "Timer break đang chạy rồi. Bạn có thể chơi với mình một chút hoặc làm mini quiz nhỏ.",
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
      <div className="grid gap-3 md:grid-cols-4">
        <section className="rounded-[1.25rem] border border-border/70 bg-card/88 p-4 md:col-span-1">
          <p className="text-xs font-black uppercase tracking-[0.12em] text-muted-foreground">Buddy level</p>
          <div className="mt-2 flex items-center justify-between gap-3">
            <p className="text-2xl font-black text-foreground">Lv. {displayUserStats.level}</p>
            {mode === "authenticated" ? (
              <span className="rounded-full bg-white/80 px-3 py-1 text-xs font-black uppercase tracking-[0.12em] text-amber-700 shadow-sm dark:bg-card/80 dark:text-amber-200">
                {displayUserStats.coins.toLocaleString("vi-VN")} xu
              </span>
            ) : null}
          </div>
          <p className="mt-2 text-sm font-semibold text-muted-foreground">
            {displayUserStats.xp}/{displayUserStats.nextLevelXp} XP
          </p>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-gradient-to-r from-primary to-accent"
              style={{ width: `${Math.min(100, Math.round((displayUserStats.xp / Math.max(displayUserStats.nextLevelXp, 1)) * 100))}%` }}
            />
          </div>
        </section>

        {[
          { icon: Zap, key: "energy", label: "Energy", value: demoStats.energy },
          { icon: BadgeCheck, key: "focus", label: "Focus", value: demoStats.focus },
          { icon: Flame, key: "motivation", label: "Joy", value: demoStats.motivation },
        ].map((item) => (
          <label className="rounded-[1.25rem] border border-border/70 bg-card/88 p-4" key={item.key}>
            <div className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-[0.12em] text-muted-foreground">
                <item.icon size={14} />
                {item.label}
              </span>
              <span className="text-sm font-black text-foreground">{item.value}</span>
            </div>
            <input
              className="mt-3 h-2 w-full cursor-not-allowed accent-violet-500 opacity-70"
              disabled
              max="100"
              min="0"
              type="range"
              value={item.value}
            />
          </label>
        ))}
      </div>


    </>
  );



  if (isFullScreen) {
    if (selectedModelType === "3d") {
      return (
        <div className="buddy-room-scene fixed inset-0 z-[100] h-[100dvh] w-screen overflow-hidden bg-slate-950">
          <button
            className="absolute top-4 right-4 z-[110] rounded-xl border border-border bg-card p-2 text-muted-foreground shadow-md hover:text-foreground"
            onClick={() => setIsFullScreen(false)}
          >
            <Shrink size={20} />
          </button>

        <div className={`absolute inset-y-0 left-0 transition-all duration-300 ease-out ${isFullScreenNewsHidden ? "w-full" : "w-full md:w-[68%]"}`}>
          <div className={`pointer-events-none absolute top-4 z-20 w-[min(62vw,230px)] sm:w-[min(52vw,260px)] md:w-[min(88%,390px)] ${buddyVoiceSide === "right" ? "right-3 sm:right-4 md:left-6 md:right-auto" : "left-3 sm:left-4 md:left-6"}`}>
            <div className="relative">
              {renderBuddyVoiceCard()}
              <div className={`absolute top-full h-4 w-4 -translate-y-2 rotate-45 border-b border-r border-white/65 bg-white/86 dark:border-white/12 dark:bg-[rgba(10,18,34,0.96)] ${buddyVoiceSide === "right" ? "right-8" : "left-8"}`} />
            </div>
          </div>
          <Suspense fallback={buddyRoomFallback}>
            <BuddyScene
              actionNonce={0}
              backgroundImage={roomBackgroundImage}
              buddy={activeBuddy}
              className="!h-full !w-full !rounded-none !border-none"
              currentAction="idle"
              equippedModel={activeEquippedModel}
              modelId={activeBuddy.id}
              onActionFinished={() => {}}
              onReady={() => {}}
              onStateChange={() => {}}
              vrmUrl={activeEquippedModel?.vrmUrl ?? "/vrm-models/vita.vrm"}
            />
          </Suspense>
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

    return (
      <div className={`buddy-room-scene fixed inset-0 z-[100] h-[100dvh] w-screen overflow-hidden bg-background/95 backdrop-blur-xl ${chasamRoomTheme.backgroundClass}`}>
        <button
          className="absolute top-4 right-4 z-[110] rounded-xl border border-border bg-card p-2 text-muted-foreground shadow-md hover:text-foreground"
          onClick={() => setIsFullScreen(false)}
        >
          <Shrink size={20} />
        </button>

        {chasamRoomTheme.image ? (
          <img alt="Chasam room background" className="absolute inset-0 h-full w-full object-cover" src={chasamRoomTheme.image} />
        ) : null}
        <div className={`absolute inset-0 ${chasamRoomTheme.overlayClass}`} />
        <div className={`absolute bottom-[11%] left-1/2 h-24 w-[58%] -translate-x-1/2 rounded-full blur-2xl ${chasamRoomTheme.floorClass}`} />
        <div className="absolute inset-x-0 bottom-0 h-[15vh] bg-gradient-to-t from-white/18 via-white/6 to-transparent" />

        <div
          className={`pointer-events-none absolute top-[7vh] z-20 w-[min(62vw,220px)] sm:w-[min(52vw,280px)] lg:w-[340px] transition-all duration-350 ease-out ${
            buddyVoiceSide === "right" ? "right-3 sm:right-4 lg:right-8" : "left-3 sm:left-4 lg:left-8"
          }`}
        >
          <div className="relative">
            {renderBuddyVoiceCard()}
            <div className={`absolute top-full h-3.5 w-3.5 -translate-y-2 rotate-45 border-b border-r border-white/65 bg-white/88 dark:border-white/12 dark:bg-[rgba(10,18,34,0.96)] ${buddyVoiceSide === "right" ? "right-8" : "left-8"}`} />
          </div>
        </div>

        <div className={`buddy-character ${isFullScreenNewsHidden ? "buddy-character--break" : "buddy-character--post-break"}`}>
          <motion.div 
             animate={rewardAnimation}
             className={`relative z-10 mx-auto w-full max-w-[980px] outline-none cursor-pointer`}
             onClick={handleBuddyTap}
          >
            <Live2DBuddyCanvas
              className="h-[400px] w-full md:h-[600px] lg:h-[800px]"
              expressionId={activeExpressionId}
              fallbackImage={activeChasamSkin.image}
              layout={chasamRoomTheme.layout}
              modelUrl={activeChasamSkin.modelUrl}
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

  return (
    <div className="mx-auto max-w-screen-2xl space-y-6" data-onboarding="buddy-room-page">
      {isQuizLocked ? (
        <section className="rounded-[1.5rem] border border-border/70 bg-card/92 p-5 text-card-foreground shadow-soft backdrop-blur">
          <p className="text-xs font-black uppercase tracking-[0.14em] text-primary/80">{t("buddy.room.quizOpenBadge")}</p>
          <h2 className="mt-2 text-xl font-black text-foreground">{t("buddy.room.quizLockedTitle")}</h2>
          <p className="mt-2 text-sm font-semibold leading-6 text-muted-foreground">
            {t("buddy.room.quizLockedDescription")}
          </p>
          <div className="mt-4">
            <Link className="primary-button" to="/quiz">
              {t("buddy.room.backToQuiz")}
            </Link>
          </div>
        </section>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px] xl:items-start">
        <section className={isFullScreenClass}>
          <div className="flex flex-col flex-1 min-w-0">
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
              {selectedModelType === "2d" && (
                <div>
                  <p className="soft-chip">AI Mentor</p>
                  <h1 className="mt-3 text-3xl font-black text-foreground md:text-4xl">
                    {activeBuddy.name}
                  </h1>
                  <p className="mt-2 max-w-2xl text-sm font-semibold leading-6 text-muted-foreground md:text-base">
                    {t("buddy.room.showing2dModel")}
                  </p>
                </div>
              )}

              <div className="flex flex-wrap gap-3">
                <button
                  className="inline-flex items-center gap-2 rounded-xl bg-card p-2 text-muted-foreground shadow-sm transition hover:bg-muted hover:text-foreground md:px-3"
                  onClick={() => setIsFullScreen(true)}
                  type="button"
                >
                  <Expand size={16} />
                  <span className="hidden text-sm font-black md:inline">{t("buddy.room.expand")}</span>
                </button>
                <Link className="secondary-button" to="/buddies">
                  {t("buddy.room.changeBuddy")}
                </Link>
                <Link className="secondary-button" to="/buddy-3d">
                  {t("buddy.room.openStore")}
                  <ArrowRight size={16} />
                </Link>
                {isUsingBuddy3D ? (
                  <button className="primary-button" onClick={disableBuddy3D} type="button">
                    {t("buddy.room.turnOff3d")}
                  </button>
                ) : hasSavedBuddy3D ? (
                  <button className="primary-button" onClick={enableBuddy3D} type="button">
                    {t("buddy.room.turnOn3d")}
                  </button>
                ) : null}
                {isChasam2D ? (
                  <>
                    <button
                      className="secondary-button disabled:opacity-55"
                      disabled={isQuizLocked}
                      onClick={() => setIsSkinTrayOpen((current) => !current)}
                      type="button"
                    >
                      <Palette size={16} /> {t("buddy.room.skinButton")}
                    </button>
                    <div className="flex flex-wrap gap-2 rounded-full border border-border/70 bg-card/72 px-2 py-2 shadow-sm">
                      {(Object.keys(chasamRoomThemes) as BuddyRoomBackgroundId[]).map((backgroundId) => {
                        const option = roomThemeLabels[backgroundId];
                        const active = preferences.backgroundId === backgroundId;
                        return (
                          <button
                            className={`rounded-full px-3 py-2 text-xs font-black uppercase tracking-[0.12em] transition ${
                              active
                                ? "bg-primary text-primary-foreground shadow-sm"
                                : "bg-transparent text-muted-foreground hover:bg-muted hover:text-foreground"
                            }`}
                            key={backgroundId}
                            onClick={() => setBackgroundId(backgroundId)}
                            type="button"
                          >
                            {option.label}
                          </button>
                        );
                      })}
                    </div>
                  </>
                ) : null}
              </div>
            </div>

            {selectedModelType === "3d" ? (
            <div className="space-y-4">
              {activeEquippedModel ? (
                <div className="relative">
                  {renderBuddyVoiceBubble(buddyVoiceSide)}
                  <Suspense fallback={buddyRoomFallback}>
                    <BuddyRoom
                      backgroundImage={roomBackgroundImage}
                      buddy={activeBuddy}
                      equippedModel={activeEquippedModel}
                      externalAction={buddy3DReactionCue as any}
                      showStatusPanel={false}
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
              ) : (
                <div className="overflow-hidden rounded-[1.85rem] border border-border/70 bg-card/60 p-6 text-sm font-semibold text-muted-foreground">
                  {t("buddy.room.showing3dModel")}
                </div>
              )}

              {renderBuddyCompanionSystems()}
            </div>
          ) : isChasam2D ? (
            <div className="space-y-4">
              <div className={`relative overflow-hidden rounded-[1.95rem] border border-border/70 shadow-[0_24px_70px_rgba(15,23,42,0.10)] ${chasamRoomTheme.backgroundClass}`}>
                {chasamRoomTheme.image ? (
                  <img alt="Chasam room background" className="absolute inset-0 h-full w-full object-cover" src={chasamRoomTheme.image} />
                ) : null}
                <div className={`absolute inset-0 ${chasamRoomTheme.overlayClass}`} />
                <div className={`absolute bottom-[11%] left-1/2 h-24 w-[58%] -translate-x-1/2 rounded-full blur-2xl ${chasamRoomTheme.floorClass}`} />
                <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-white/18 via-white/6 to-transparent" />

                <div className="relative z-10 flex min-h-[460px] flex-col justify-end px-4 pb-4 pt-14 md:min-h-[620px] md:px-6 md:pb-5 md:pt-16">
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
                      expressionId={activeExpressionId}
                      fallbackImage={activeChasamSkin.image}
                      layout={chasamRoomTheme.layout}
                      modelUrl={activeChasamSkin.modelUrl}
                      motionIndex={activeMotion.index}
                      motionNonce={motionNonce}
                    />
                  </motion.div>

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
                          {rewardBurst.label} unlocked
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
                        <p className="text-xs font-black uppercase tracking-[0.14em] text-muted-foreground">Skin closet</p>
                        <h2 className="mt-1 text-lg font-black text-foreground">Chọn skin buddy</h2>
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

              {renderBuddyCompanionSystems()}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="relative overflow-hidden rounded-[1.85rem] border border-border/70 bg-[radial-gradient(circle_at_top,rgba(248,250,252,0.96),rgba(241,245,249,0.88)_44%,rgba(255,255,255,0.98)_100%)] p-4 shadow-inner backdrop-blur md:p-5">
                <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(255,255,255,0.08),rgba(15,23,42,0.08))]" />
                {renderBuddyVoiceBubble(buddyVoiceSide, "top-4 md:top-6")}
                <div className="relative z-10">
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

              {renderBuddyCompanionSystems()}
            </div>
          )}

          </div>
        </section>

        <div className="space-y-4">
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
              <>
                <div className="flex justify-end">
                  <button
                    className="rounded-xl border border-border/80 bg-card/90 px-3 py-2 text-xs font-black text-muted-foreground shadow-sm transition hover:bg-muted hover:text-foreground"
                    onClick={() => setIsStudyReminderUIHidden(true)}
                    type="button"
                  >
                    {t("buddy.room.hideReminders")}
                  </button>
                </div>
                <NotificationPermissionCard />
                <StudyReminderSettings />
              </>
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
              onBreakComplete={returnToQuiz}
              onReturnNow={returnToQuiz}
            />
          ) : (
            <section className="rounded-[1.5rem] border border-border/70 bg-card/90 p-4 shadow-soft" data-onboarding="buddy-mini-quiz">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-black uppercase tracking-[0.14em] text-muted-foreground">{t("buddy.miniQuiz.title")}</p>
                  <h2 className="mt-1 text-lg font-black text-foreground">{t("buddy.miniQuiz.label")}</h2>
                </div>
                <div className="grid h-10 w-10 place-items-center rounded-2xl bg-amber-100 text-amber-700">
                  <Brain size={18} />
                </div>
              </div>

              <p className="mt-3 text-sm font-semibold leading-6 text-muted-foreground">
                {t("buddy.room.miniQuizHint")}
              </p>

              <div className="mt-4">
                <MiniQuizPanel compact onCompleted={(attempt) => void handleBreakMiniQuizComplete(attempt, 0)} />
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
