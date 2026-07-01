import {
  ArrowLeft,
  ArrowRight,
  AudioLines,
  BookOpenCheck,
  CheckCircle2,
  Clock3,
  Coins,
  House,
  LoaderCircle,
  ShoppingBag,
  Sparkles,
  VolumeX,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import { TutorAvatar } from "../../components/tutor/TutorAvatar";
import { getActiveSpeechRequestToken, isSpeechSupported, preloadVoices, speakText, stopTourSpeech } from "../../services/speechService";
import {
  ONBOARDING_CLOSE_MOBILE_MENU_EVENT,
  ONBOARDING_OPEN_MOBILE_MENU_EVENT,
} from "./onboardingStorage";
import { HOME_ROUTE, resolveOnboardingVoiceText, type OnboardingStep } from "./onboardingSteps";

type TargetBox = {
  height: number;
  left: number;
  top: number;
  width: number;
};

type FloatingPanelStyle = {
  left: number;
  top: number;
  width: number;
};

type TutorGuideStyle = {
  avatarLeft: number;
  avatarTop: number;
  bubbleLeft: number;
  bubbleTop: number;
  bubbleWidth: number;
  bubblePointerLeft?: number;
  avatarScale?: number;
};

type RectBox = {
  bottom: number;
  left: number;
  right: number;
  top: number;
};

type StepTargetResolution = {
  alternate?: string;
  preferred?: string;
};

type WaitForTargetResult = {
  selector: string;
  target: Element;
};

type TourVoiceStatus = "idle" | "pending" | "speaking";
type FloatingTutorSafety = "safe" | "unsafe";

const TARGET_WAIT_MS = 1200;
const TARGET_POLL_MS = 100;
const VOICE_STORAGE_KEY = "study-buddy:tutor-voice-enabled";
const TOUR_VOICE_UNLOCK_TIMEOUT_MS = 15000;
const AUTHENTICATED_VI_ONBOARDING_AUDIO: Record<string, string> = {
  welcome: "/onboarding-voice/authenticated/vi/1.mp3",
  quiz: "/onboarding-voice/authenticated/vi/2.mp3",
  "quiz-session": "/onboarding-voice/authenticated/vi/3.mp3",
  pomodoro: "/onboarding-voice/authenticated/vi/4.mp3",
  coins: "/onboarding-voice/authenticated/vi/5.mp3",
  "store-buddy-room": "/onboarding-voice/authenticated/vi/6.mp3",
  tutor: "/onboarding-voice/authenticated/vi/7.mp3",
};

function isVisibleElement(element: Element) {
  const rect = element.getBoundingClientRect();
  const style = window.getComputedStyle(element);
  return rect.width > 0 && rect.height > 0 && style.visibility !== "hidden" && style.display !== "none";
}

function findVisibleTarget(selector?: string) {
  if (!selector || typeof document === "undefined") return null;
  return Array.from(document.querySelectorAll(selector)).find(isVisibleElement) ?? null;
}

function isMobileViewport() {
  return typeof window !== "undefined" && window.matchMedia("(max-width: 1023px)").matches;
}

function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function getTargetBox(element: Element | null): TargetBox | null {
  if (!element) return null;

  const rect = element.getBoundingClientRect();
  const padding = 12;
  const left = Math.max(12, Math.min(window.innerWidth - 12, rect.left - padding));
  const right = Math.max(left, Math.min(window.innerWidth - 12, rect.right + padding));
  const top = Math.max(12, Math.min(window.innerHeight - 12, rect.top - padding));
  const bottom = Math.max(top, Math.min(window.innerHeight - 12, rect.bottom + padding));

  return {
    height: bottom - top,
    left,
    top,
    width: right - left,
  };
}

function scrollTargetIntoView(element: Element, isMobile: boolean) {
  const rect = element.getBoundingClientRect();
  const viewportPadding = isMobile ? 78 : 96;
  const centeredTop = window.scrollY + rect.top - (window.innerHeight - rect.height) / 2;
  const paddedTop = window.scrollY + rect.top - viewportPadding;
  const nextTop = rect.height > window.innerHeight - viewportPadding * 2 ? paddedTop : centeredTop;

  window.scrollTo({
    behavior: "auto",
    top: Math.max(0, nextTop),
  });
}

function getStepFallbackTargetBox(_stepId: string, _isMobile: boolean): TargetBox | null {
  if (typeof window === "undefined") return null;
  if (_stepId.includes("pomodoro")) {
    const width = _isMobile ? Math.min(window.innerWidth - 24, 360) : Math.min(320, window.innerWidth - 48);
    const height = _isMobile ? 140 : 176;
    const left = _isMobile ? 12 : Math.max(24, window.innerWidth - width - 32);
    const top = _isMobile ? Math.max(96, Math.min(window.innerHeight - height - 24, 176)) : Math.max(132, Math.min(window.innerHeight - height - 40, 220));

    return {
      height,
      left,
      top,
      width,
    };
  }
  return null;
}

function resolveStepSelectors(step: OnboardingStep | undefined, isMobile: boolean): StepTargetResolution {
  if (!step) return {};

  if (isMobile) {
    return {
      alternate: step.target,
      preferred: step.mobileTarget ?? step.target,
    };
  }

  return {
    alternate: step.mobileTarget,
    preferred: step.target ?? step.mobileTarget,
  };
}

function waitForTarget(selectors: StepTargetResolution, signal: AbortSignal, timeoutMs: number | null = TARGET_WAIT_MS) {
  return new Promise<WaitForTargetResult | null>((resolve) => {
    const startedAt = Date.now();

    const check = () => {
      if (signal.aborted) {
        resolve(null);
        return;
      }

      const orderedSelectors = [selectors.preferred, selectors.alternate].filter((selector): selector is string => Boolean(selector));
      for (const selector of orderedSelectors) {
        const target = findVisibleTarget(selector);
        if (target) {
          resolve({ selector, target });
          return;
        }
      }

      if (orderedSelectors.length === 0) {
        resolve(null);
        return;
      }

      if (timeoutMs !== null && Date.now() - startedAt >= timeoutMs) {
        resolve(null);
        return;
      }

      window.setTimeout(check, TARGET_POLL_MS);
    };

    check();
  });
}

function getStepIcon(stepId: string) {
  if (stepId.includes("quiz")) return BookOpenCheck;
  if (stepId.includes("pomodoro")) return Clock3;
  if (stepId.includes("coin")) return Coins;
  if (stepId.includes("store") || stepId.includes("shop")) return ShoppingBag;
  if (stepId.includes("buddy")) return House;
  return Sparkles;
}

function getStepHintKey(stepId: string) {
  if (stepId.includes("welcome")) return "onboarding.hintWelcome";
  if (stepId.includes("quiz-screen")) return "onboarding.hintQuizScreen";
  if (stepId.includes("quiz-session")) return "onboarding.hintQuizSession";
  if (stepId.includes("quiz")) return "onboarding.hintQuiz";
  if (stepId.includes("pomodoro")) return "onboarding.hintPomodoro";
  if (stepId.includes("coin")) return "onboarding.hintCoins";
  if (stepId.includes("store") || stepId.includes("buddy")) return "onboarding.hintStoreBuddy";
  return "onboarding.hintTutor";
}

function getFloatingPanelStyle(targetBox: TargetBox | null, isMobile: boolean, stepId?: string): FloatingPanelStyle | null {
  if (typeof window === "undefined") return null;

  const viewportWidth = window.innerWidth;
  const viewportHeight = window.innerHeight;
  const margin = isMobile ? 12 : 20;
  const panelWidth = isMobile ? Math.min(viewportWidth - margin * 2, 380) : Math.min(460, viewportWidth - margin * 2);
  const estimatedPanelHeight = isMobile ? 310 : 380;
  const clampLeft = (value: number) => Math.max(margin, Math.min(viewportWidth - panelWidth - margin, value));
  const clampTop = (value: number) => Math.max(margin, Math.min(viewportHeight - estimatedPanelHeight - margin, value));

  if (!targetBox) {
    return {
      left: clampLeft(isMobile ? margin : viewportWidth - panelWidth - 32),
      top: clampTop(isMobile ? viewportHeight - estimatedPanelHeight - margin : 28),
      width: panelWidth,
    };
  }

  const gap = isMobile ? 12 : 18;
  const targetRect: RectBox = {
    bottom: targetBox.top + targetBox.height,
    left: targetBox.left,
    right: targetBox.left + targetBox.width,
    top: targetBox.top,
  };
  const targetCenterX = targetBox.left + targetBox.width / 2;
  const targetCenterY = targetBox.top + targetBox.height / 2;
  const baseCandidates = [
    {
      left: targetCenterX - panelWidth / 2,
      top: targetBox.top + targetBox.height + gap,
      weight: 1,
    },
    {
      left: targetCenterX - panelWidth / 2,
      top: targetBox.top - estimatedPanelHeight - gap,
      weight: 1.1,
    },
    {
      left: targetBox.left + targetBox.width + gap,
      top: targetCenterY - estimatedPanelHeight / 2,
      weight: 1.2,
    },
    {
      left: targetBox.left - panelWidth - gap,
      top: targetCenterY - estimatedPanelHeight / 2,
      weight: stepId?.includes("quiz-session") ? 0.9 : 1.25,
    },
  ];
  const candidates = baseCandidates.map((candidate) => {
    const left = clampLeft(candidate.left);
    const top = clampTop(candidate.top);
    const rect: RectBox = {
      bottom: top + estimatedPanelHeight,
      left,
      right: left + panelWidth,
      top,
    };
    const centerX = left + panelWidth / 2;
    const centerY = top + estimatedPanelHeight / 2;
    const distance = Math.abs(centerX - targetCenterX) + Math.abs(centerY - targetCenterY);
    return {
      ...candidate,
      distance,
      left,
      overlaps: boxesOverlap(rect, targetRect),
      rect,
      top,
    };
  });
  const sortedCandidates = candidates.sort((a, b) => (a.overlaps === b.overlaps ? a.distance * a.weight - b.distance * b.weight : Number(a.overlaps) - Number(b.overlaps)));
  const selectedCandidate = sortedCandidates[0];

  return {
    left: selectedCandidate.left,
    top: selectedCandidate.top,
    width: panelWidth,
  };
}

function boxesOverlap(a: RectBox, b: RectBox) {
  return !(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom);
}

function getTutorGuideStyle(
  targetBox: TargetBox | null,
  panelStyle: FloatingPanelStyle | null,
  isMobile: boolean,
  stepId?: string,
): TutorGuideStyle | null {
  if (typeof window === "undefined") return null;

  const viewportWidth = window.innerWidth;
  const viewportHeight = window.innerHeight;
  const margin = 16;
  const avatarWidth = isMobile ? 72 : 88;
  const avatarHeight = isMobile ? 120 : 150;
  const bubbleWidth = isMobile ? 180 : 220;
  const bubbleHeight = isMobile ? 96 : 108;
  const gap = isMobile ? 10 : 14;
  const cardRect: RectBox | null = panelStyle
    ? {
        left: panelStyle.left,
        top: panelStyle.top,
        right: panelStyle.left + panelStyle.width,
        bottom: panelStyle.top + (isMobile ? 300 : 380),
      }
    : null;
  const targetRect: RectBox | null = targetBox
    ? {
        left: Math.max(margin, targetBox.left - 10),
        top: Math.max(margin, targetBox.top - 10),
        right: Math.min(viewportWidth - margin, targetBox.left + targetBox.width + 10),
        bottom: Math.min(viewportHeight - margin, targetBox.top + targetBox.height + 10),
      }
    : null;
  const avoidRects = [cardRect, targetRect].filter(Boolean) as RectBox[];

  const clampLeft = (value: number, width: number) => Math.max(margin, Math.min(viewportWidth - margin - width, value));
  const clampTop = (value: number, height: number) => Math.max(margin, Math.min(viewportHeight - margin - height, value));

  if (targetBox && stepId?.includes("quiz-session")) {
    const avatarLeft = clampLeft(targetBox.left + targetBox.width + 26, avatarWidth);
    const avatarTop = clampTop(targetBox.top + targetBox.height / 2 - avatarHeight / 2 + 20, avatarHeight);
    const bubbleLeft = clampLeft(avatarLeft + avatarWidth + 10, bubbleWidth);
    const bubbleTop = clampTop(avatarTop - 8, bubbleHeight);
    return sanitizeTutorGuideStyle({
      avatarLeft,
      avatarTop,
      avatarScale: isMobile ? 0.68 : 0.8,
      bubbleLeft,
      bubblePointerLeft: 28,
      bubbleTop,
      bubbleWidth,
    }, isMobile);
  }

  if (targetBox && stepId?.includes("quiz-screen")) {
    const avatarLeft = clampLeft(targetBox.left + targetBox.width - avatarWidth - 36, avatarWidth);
    const avatarTop = clampTop(targetBox.top + targetBox.height - avatarHeight - 30, avatarHeight);
    const bubbleLeft = clampLeft(avatarLeft - bubbleWidth - 14, bubbleWidth);
    const bubbleTop = clampTop(avatarTop + 14, bubbleHeight);
    return sanitizeTutorGuideStyle({
      avatarLeft,
      avatarTop,
      avatarScale: isMobile ? 0.66 : 0.78,
      bubbleLeft,
      bubblePointerLeft: bubbleWidth - 32,
      bubbleTop,
      bubbleWidth,
    }, isMobile);
  }

  if (targetBox && stepId?.includes("quiz")) {
    const avatarLeft = clampLeft(
      Math.min(targetBox.left + targetBox.width + 30, (panelStyle?.left ?? viewportWidth - margin) - avatarWidth - 34),
      avatarWidth,
    );
    const avatarTop = clampTop(targetBox.top + targetBox.height / 2 - avatarHeight / 2 + 14, avatarHeight);
    const bubbleLeft = clampLeft(avatarLeft - 18, bubbleWidth);
    const bubbleTop = clampTop(avatarTop - bubbleHeight + 18, bubbleHeight);
    return sanitizeTutorGuideStyle({
      avatarLeft,
      avatarTop,
      avatarScale: isMobile ? 0.68 : 0.82,
      bubbleLeft,
      bubblePointerLeft: Math.min(bubbleWidth - 28, 126),
      bubbleTop,
      bubbleWidth,
    }, isMobile);
  }

  if (targetBox && stepId?.includes("coin")) {
    const avatarLeft = clampLeft(
      Math.min(targetBox.left + targetBox.width / 2 - avatarWidth / 2, (panelStyle?.left ?? viewportWidth - margin) - avatarWidth - 44),
      avatarWidth,
    );
    const avatarTop = clampTop(targetBox.top + targetBox.height + 50, avatarHeight);
    const bubbleLeft = clampLeft(avatarLeft - bubbleWidth - 22, bubbleWidth);
    const bubbleTop = clampTop(avatarTop + 20, bubbleHeight);
    return sanitizeTutorGuideStyle({
      avatarLeft,
      avatarTop,
      avatarScale: isMobile ? 0.66 : 0.8,
      bubbleLeft,
      bubblePointerLeft: Math.min(bubbleWidth - 32, 94),
      bubbleTop,
      bubbleWidth,
    }, isMobile);
  }

  if (targetBox && stepId?.includes("store-buddy-room")) {
    const avatarLeft = clampLeft(targetBox.left + targetBox.width + 36, avatarWidth);
    const avatarTop = clampTop(targetBox.top + targetBox.height + 44, avatarHeight);
    const bubbleLeft = clampLeft(avatarLeft + avatarWidth + 20, bubbleWidth);
    const bubbleTop = clampTop(avatarTop + 12, bubbleHeight);
    return sanitizeTutorGuideStyle({
      avatarLeft,
      avatarTop,
      avatarScale: isMobile ? 0.68 : 0.82,
      bubbleLeft,
      bubblePointerLeft: 34,
      bubbleTop,
      bubbleWidth,
    }, isMobile);
  }

  if (stepId?.includes("pomodoro")) {
    const focusLeft = targetBox?.left ?? (isMobile ? 18 : Math.max(24, viewportWidth - 360));
    const focusTop = targetBox?.top ?? (isMobile ? 178 : 156);
    const focusWidth = targetBox?.width ?? (isMobile ? viewportWidth - 36 : 320);
    const avatarLeft = clampLeft(focusLeft + focusWidth - avatarWidth - 12, avatarWidth);
    const avatarTop = clampTop(focusTop + 92, avatarHeight);
    const bubbleLeft = clampLeft(avatarLeft - bubbleWidth - 16, bubbleWidth);
    const bubbleTop = clampTop(avatarTop + 10, bubbleHeight);
    return sanitizeTutorGuideStyle({
      avatarLeft,
      avatarTop,
      avatarScale: isMobile ? 0.68 : 0.8,
      bubbleLeft,
      bubblePointerLeft: bubbleWidth - 34,
      bubbleTop,
      bubbleWidth,
    }, isMobile);
  }

  const candidates = targetBox
    ? [
        { left: targetBox.left + targetBox.width + gap, top: targetBox.top + targetBox.height + gap },
        { left: targetBox.left - avatarWidth - gap, top: targetBox.top + targetBox.height + gap },
        { left: targetBox.left + targetBox.width + gap, top: targetBox.top - avatarHeight - gap },
        { left: targetBox.left - avatarWidth - gap, top: targetBox.top - avatarHeight - gap },
        { left: targetBox.left + targetBox.width / 2 - avatarWidth / 2, top: targetBox.top + targetBox.height + gap },
        { left: targetBox.left + targetBox.width / 2 - avatarWidth / 2, top: targetBox.top - avatarHeight - gap },
      ].map((candidate) => ({
        left: Math.max(margin, Math.min(viewportWidth - margin - avatarWidth, candidate.left)),
        top: Math.max(margin, Math.min(viewportHeight - margin - avatarHeight - 20, candidate.top)),
      }))
    : [
        {
          left: panelStyle ? Math.max(margin, panelStyle.left - avatarWidth - 18) : margin,
          top: panelStyle ? Math.min(viewportHeight - margin - avatarHeight - 20, panelStyle.top + 210) : margin + 140,
        },
        {
          left: panelStyle ? Math.max(margin, panelStyle.left - avatarWidth - 18) : margin,
          top: panelStyle ? Math.min(viewportHeight - margin - avatarHeight - 20, panelStyle.top + 120) : margin + 40,
        },
      ];

  const selectedCandidate =
    candidates.find((candidate) => {
      const avatarRect: RectBox = {
        left: candidate.left,
        top: candidate.top,
        right: candidate.left + avatarWidth,
        bottom: candidate.top + avatarHeight,
      };
      return avoidRects.every((rect) => !boxesOverlap(avatarRect, rect));
    }) ?? candidates[0];

  const avatarLeft = selectedCandidate.left;
  const avatarTop = selectedCandidate.top;

  let bubbleLeft = Math.max(
    margin,
    Math.min(viewportWidth - bubbleWidth - margin, avatarLeft + avatarWidth / 2 - bubbleWidth / 2),
  );
  let bubbleTop = Math.max(margin, avatarTop - bubbleHeight - 8);

  const bubbleRectInitial: RectBox = {
    left: bubbleLeft,
    top: bubbleTop,
    right: bubbleLeft + bubbleWidth,
    bottom: bubbleTop + bubbleHeight,
  };

  if (avoidRects.some((rect) => boxesOverlap(bubbleRectInitial, rect))) {
    const shiftedLeft = panelStyle ? Math.max(margin, panelStyle.left - bubbleWidth - 18) : bubbleLeft;
    const shiftedRect: RectBox = {
      left: shiftedLeft,
      top: bubbleTop,
      right: shiftedLeft + bubbleWidth,
      bottom: bubbleTop + bubbleHeight,
    };
    if (!avoidRects.some((rect) => boxesOverlap(shiftedRect, rect))) {
      bubbleLeft = shiftedLeft;
    } else {
      bubbleTop = Math.min(viewportHeight - bubbleHeight - margin, avatarTop + avatarHeight + 8);
    }
  }

  const bubbleRectFinal: RectBox = {
    left: bubbleLeft,
    top: bubbleTop,
    right: bubbleLeft + bubbleWidth,
    bottom: bubbleTop + bubbleHeight,
  };

  if (avoidRects.some((rect) => boxesOverlap(bubbleRectFinal, rect))) {
    bubbleTop = Math.max(margin, avatarTop - bubbleHeight - 18);
  }

  return sanitizeTutorGuideStyle({
    avatarLeft,
    avatarTop,
    avatarScale: isMobile ? 0.68 : 0.76,
    bubbleLeft,
    bubblePointerLeft: bubbleWidth / 2 - 6,
    bubbleTop,
    bubbleWidth,
  }, isMobile);
}

function sanitizeTutorGuideStyle(style: TutorGuideStyle, isMobile: boolean): TutorGuideStyle {
  if (typeof window === "undefined") return style;

  const margin = 14;
  const avatarWidth = isMobile ? 72 : 88;
  const avatarHeight = isMobile ? 120 : 150;
  const bubbleHeight = isMobile ? 96 : 108;
  const bubbleWidth = style.bubbleWidth;
  const avatarLeft = Math.max(margin, Math.min(window.innerWidth - margin - avatarWidth, style.avatarLeft));
  const avatarTop = Math.max(margin, Math.min(window.innerHeight - margin - avatarHeight, style.avatarTop));
  const bubbleLeft = Math.max(margin, Math.min(window.innerWidth - margin - bubbleWidth, style.bubbleLeft));
  const bubbleTop = Math.max(margin, Math.min(window.innerHeight - margin - bubbleHeight, style.bubbleTop));

  return {
    ...style,
    avatarLeft,
    avatarTop,
    bubbleLeft,
    bubbleTop,
    bubblePointerLeft:
      style.bubblePointerLeft == null
        ? style.bubblePointerLeft
        : Math.max(18, Math.min(style.bubbleWidth - 18, style.bubblePointerLeft)),
  };
}

export function GuidedTour({
  isOpen,
  steps,
  onClose,
  runId,
  runMode = "replay",
}: {
  isOpen: boolean;
  steps: OnboardingStep[];
  onClose: (completed: boolean) => void;
  runId: number;
  runMode?: "first-time" | "replay";
}) {
  const { i18n, t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const [stepIndex, setStepIndex] = useState(0);
  const [targetBox, setTargetBox] = useState<TargetBox | null>(null);
  const [isPreparingStep, setIsPreparingStep] = useState(false);
  const [isTargetMissingFallback, setIsTargetMissingFallback] = useState(false);
  const [isMobile, setIsMobile] = useState(() => isMobileViewport());
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isWaitingForVoiceRetry, setIsWaitingForVoiceRetry] = useState(false);
  const [stepVisitKey, setStepVisitKey] = useState(0);
  const [voiceReplayRequest, setVoiceReplayRequest] = useState(0);
  const [tourVoiceStatus, setTourVoiceStatus] = useState<TourVoiceStatus>("idle");
  const [floatingTutorSafety, setFloatingTutorSafety] = useState<FloatingTutorSafety>("safe");
  const [reducedMotion, setReducedMotion] = useState(() => prefersReducedMotion());
  const shouldFollowTourRouteRef = useRef(false);
  const speechRunIdRef = useRef(0);
  const activeSpeechTokenRef = useRef(0);
  const voiceUnlockTimeoutRef = useRef<number | null>(null);
  const recordedAudioRef = useRef<HTMLAudioElement | null>(null);
  const lastVoiceVisitSignatureRef = useRef("");
  const voiceAutoRetryRef = useRef<Record<string, number>>({});
  const floatingPanelRef = useRef<HTMLElement | null>(null);
  const floatingTutorRef = useRef<HTMLDivElement | null>(null);
  const stepVoiceRetryRef = useRef<Record<string, boolean>>({});
  const floatingPanelFrameRef = useRef<number | null>(null);
  const floatingTutorFrameRef = useRef<number | null>(null);
  const targetRefreshFrameRef = useRef<number | null>(null);
  const visibleSteps = useMemo(() => steps, [steps]);
  const currentStep = visibleSteps[stepIndex];
  const isLastStep = stepIndex === visibleSteps.length - 1;
  const stepSelectors = useMemo(() => resolveStepSelectors(currentStep, isMobile), [currentStep, isMobile]);
  const activeTarget = stepSelectors.preferred ?? stepSelectors.alternate;
  const shouldWaitForFirstTimeTarget = runMode === "first-time" && Boolean(activeTarget) && !currentStep?.optional;
  const canMoveForward = !shouldWaitForFirstTimeTarget || Boolean(targetBox) || isTargetMissingFallback;
  const voiceEnabled =
    typeof window !== "undefined" ? window.localStorage.getItem(VOICE_STORAGE_KEY) !== "false" : true;
  const isVoiceSupported = typeof window !== "undefined" ? isSpeechSupported() : false;
  const currentStepId = currentStep?.id ?? "";
  const voiceText = currentStep ? resolveOnboardingVoiceText(currentStep, i18n.language, (key) => t(key)) : "";
  const recordedVoiceSrc =
    !i18n.language.startsWith("en") && currentStepId
      ? AUTHENTICATED_VI_ONBOARDING_AUDIO[currentStepId] ?? null
      : null;
  const shouldUseRecordedVoice = Boolean(recordedVoiceSrc);
  const shouldUseEnglishTtsVoice =
    i18n.language.startsWith("en") &&
    !shouldUseRecordedVoice &&
    isVoiceSupported &&
    Boolean(voiceText.trim());
  const shouldUseVoice = isOpen && voiceEnabled && (shouldUseRecordedVoice || shouldUseEnglishTtsVoice);
  const isVoiceLocked = tourVoiceStatus === "speaking";
  const canMoveBackward = !isVoiceLocked;
  const voiceVisitSignature = currentStepId
    ? `${runId}:${currentStepId}:${stepVisitKey}:${voiceReplayRequest}:${i18n.language}`
    : "";
  const currentHint = currentStep ? t(getStepHintKey(currentStepId)) : t("onboarding.hintTutor");
  const isIntroStep = stepIndex === 0;
  const shouldShowStepPreview = !isIntroStep && !isLastStep;
  const isTargetStep = Boolean(activeTarget) && !isIntroStep;
  const floatingPanelStyle = currentStep ? getFloatingPanelStyle(targetBox, isMobile, currentStepId) : null;
  const tutorGuideStyle = currentStep ? getTutorGuideStyle(targetBox, floatingPanelStyle, isMobile, currentStepId) : null;
  const canMountFloatingTutor =
    !isMobile &&
    (typeof window === "undefined" || window.innerWidth >= 1280);
  const shouldRenderFloatingTutor = Boolean(isTargetStep && tutorGuideStyle && canMountFloatingTutor);
  const showFloatingTutor = shouldRenderFloatingTutor && floatingTutorSafety === "safe";
  const floatingTutorRenderStyle: TutorGuideStyle = tutorGuideStyle ?? {
    avatarLeft: 24,
    avatarScale: 0.72,
    avatarTop: 24,
    bubbleLeft: 24,
    bubblePointerLeft: 28,
    bubbleTop: 24,
    bubbleWidth: 220,
  };
  const clearVoiceUnlockTimeout = useCallback(() => {
    if (voiceUnlockTimeoutRef.current !== null) {
      window.clearTimeout(voiceUnlockTimeoutRef.current);
      voiceUnlockTimeoutRef.current = null;
    }
  }, []);

  const unlockTourVoice = useCallback(() => {
    clearVoiceUnlockTimeout();
    setIsSpeaking(false);
    setIsWaitingForVoiceRetry(false);
    setTourVoiceStatus("idle");
  }, [clearVoiceUnlockTimeout]);

  const stopRecordedTourAudio = useCallback(() => {
    const currentAudio = recordedAudioRef.current;
    if (!currentAudio) return;
    recordedAudioRef.current = null;
    currentAudio.pause();
    currentAudio.removeAttribute("src");
    currentAudio.load();
  }, []);

  const stopCurrentTourVoice = useCallback(() => {
    speechRunIdRef.current += 1;
    activeSpeechTokenRef.current = getActiveSpeechRequestToken();
    stopRecordedTourAudio();
    stopTourSpeech();
    unlockTourVoice();
  }, [stopRecordedTourAudio, unlockTourVoice]);

  const resetTourState = useCallback(() => {
    shouldFollowTourRouteRef.current = false;
    stepVoiceRetryRef.current = {};
    voiceAutoRetryRef.current = {};
    clearVoiceUnlockTimeout();
    activeSpeechTokenRef.current = 0;
    stopRecordedTourAudio();
    setIsTargetMissingFallback(false);
    setTargetBox(null);
    setIsPreparingStep(false);
    setIsWaitingForVoiceRetry(false);
    setFloatingTutorSafety("safe");
    lastVoiceVisitSignatureRef.current = "";
    setStepVisitKey(0);
    setVoiceReplayRequest(0);
    setStepIndex(0);
    setIsSpeaking(false);
    setTourVoiceStatus("idle");
  }, [clearVoiceUnlockTimeout, stopRecordedTourAudio]);

  const skipCurrentStepVoice = useCallback(() => {
    stopCurrentTourVoice();
  }, [stopCurrentTourVoice]);

  useEffect(() => {
    if (!isOpen || visibleSteps.length === 0) return;
    setStepIndex((current) => Math.min(current, visibleSteps.length - 1));
  }, [isOpen, visibleSteps.length]);

  useEffect(() => {
    if (!isOpen || !currentStepId) return;
    setIsWaitingForVoiceRetry(false);
    setFloatingTutorSafety("safe");
    stepVoiceRetryRef.current[currentStepId] = false;
    voiceAutoRetryRef.current[voiceVisitSignature] = 0;
  }, [currentStepId, isOpen, runId]);

  function moveToStep(nextIndex: number) {
    if (nextIndex >= visibleSteps.length) {
      onClose(true);
      return;
    }
    if (nextIndex < 0) return;
    shouldFollowTourRouteRef.current = true;
    setIsTargetMissingFallback(false);
    setStepVisitKey((current) => current + 1);
    setStepIndex(nextIndex);
  }

  function closeTutorial() {
    stopCurrentTourVoice();
    resetTourState();
    onClose(false);
  }

  useEffect(() => {
    if (!isOpen) return;
    resetTourState();
  }, [isOpen, resetTourState, runId]);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(max-width: 1023px)");
    const syncViewport = () => setIsMobile(mediaQuery.matches);
    syncViewport();
    mediaQuery.addEventListener("change", syncViewport);
    return () => mediaQuery.removeEventListener("change", syncViewport);
  }, []);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncPreference = () => setReducedMotion(mediaQuery.matches);
    syncPreference();
    mediaQuery.addEventListener("change", syncPreference);
    return () => mediaQuery.removeEventListener("change", syncPreference);
  }, []);

  useEffect(() => {
    if (!isOpen || !currentStep) return undefined;

    const controller = new AbortController();

    const findMatchingStepIndex = (routePath: string) => (
      visibleSteps.findIndex((step, index) => index > stepIndex && (step.route ?? HOME_ROUTE) === routePath)
    );

    async function prepareStep() {
      setIsPreparingStep(true);
      setTargetBox(null);
      setIsTargetMissingFallback(false);

      const nextRoute = currentStep.route ?? HOME_ROUTE;
      if (location.pathname !== nextRoute) {
        if (!shouldFollowTourRouteRef.current) {
          const matchingStepIndex = findMatchingStepIndex(location.pathname);
          if (matchingStepIndex >= 0) {
            setStepVisitKey((current) => current + 1);
            setStepIndex(matchingStepIndex);
            setIsPreparingStep(false);
            return;
          }
          closeTutorial();
          return;
        }
        shouldFollowTourRouteRef.current = false;
        navigate(nextRoute);
        return;
      }

      shouldFollowTourRouteRef.current = false;

      if (isMobile) {
        if (currentStep.beforeStep === "openMobileMenu") {
          window.dispatchEvent(new CustomEvent(ONBOARDING_OPEN_MOBILE_MENU_EVENT));
        } else {
          window.dispatchEvent(new CustomEvent(ONBOARDING_CLOSE_MOBILE_MENU_EVENT));
        }
        await new Promise((resolve) => window.setTimeout(resolve, 180));
      }

      if (!activeTarget) {
        setIsPreparingStep(false);
        return;
      }

      const targetResult = await waitForTarget(
        stepSelectors,
        controller.signal,
        currentStep.waitMs ?? (shouldWaitForFirstTimeTarget ? Math.max(TARGET_WAIT_MS * 4, 4200) : TARGET_WAIT_MS),
      );
      if (controller.signal.aborted) return;

      if (!targetResult) {
        const fallbackTarget = getStepFallbackTargetBox(currentStep.id, isMobile);
        if (fallbackTarget) {
          setTargetBox(fallbackTarget);
        }
        setIsTargetMissingFallback(true);
        setIsPreparingStep(false);
        return;
      }

      const { target } = targetResult;
      scrollTargetIntoView(target, isMobile);
      let syncAttempts = 0;
      const syncTargetBox = () => {
        if (controller.signal.aborted) return;
        scrollTargetIntoView(target, isMobile);
        setIsTargetMissingFallback(false);
        setTargetBox(getTargetBox(target));
        syncAttempts += 1;
        if (syncAttempts < 5) {
          window.setTimeout(syncTargetBox, 140);
          return;
        }
        setIsPreparingStep(false);
      };
      window.setTimeout(syncTargetBox, isMobile ? 80 : 120);
    }

    void prepareStep();

    return () => {
      controller.abort();
    };
  }, [
    activeTarget,
    currentStep,
    isMobile,
    isOpen,
    location.pathname,
    navigate,
    shouldWaitForFirstTimeTarget,
    stepIndex,
    stepSelectors,
    visibleSteps,
  ]);

  function isIntentionalSpeechInterruption(reason?: string) {
    return reason === "interrupted" || reason === "canceled" || reason === "cancelled";
  }

  useEffect(() => {
    if (!isOpen || !currentStep || isPreparingStep) return;

    if (!voiceEnabled) {
      stopCurrentTourVoice();
      if (import.meta.env.DEV) {
        console.warn(`[onboarding] Voice is disabled for step "${currentStep.id}".`);
      }
      return;
    }

    if (!shouldUseRecordedVoice && !shouldUseEnglishTtsVoice) {
      stopCurrentTourVoice();
      if (import.meta.env.DEV) {
        console.warn(`[onboarding] Speech synthesis is not supported for step "${currentStep.id}".`);
      }
      return;
    }

    if (!shouldUseRecordedVoice && !voiceText.trim()) {
      stopCurrentTourVoice();
      if (import.meta.env.DEV) {
        console.warn(`[onboarding] Step "${currentStep.id}" has no usable voice text.`);
      }
      return;
    }

    if (lastVoiceVisitSignatureRef.current === voiceVisitSignature) {
      return;
    }

    stopCurrentTourVoice();

    const speechRunId = speechRunIdRef.current + 1;
    speechRunIdRef.current = speechRunId;
    activeSpeechTokenRef.current = 0;
    setTourVoiceStatus("pending");
    setIsSpeaking(false);
    let hasStarted = false;
    let isDisposed = false;
    let startGuardTimeout: number | null = null;

    const finishVoice = (reason: "blocked" | "end" | "error", detail?: string) => {
      if (speechRunIdRef.current !== speechRunId) return;
      if (startGuardTimeout !== null) {
        window.clearTimeout(startGuardTimeout);
        startGuardTimeout = null;
      }
      unlockTourVoice();
      const isIntentionalInterrupt = reason === "error" && isIntentionalSpeechInterruption(detail);
      if (
        !hasStarted &&
        reason !== "end" &&
        !isIntentionalInterrupt &&
        !stepVoiceRetryRef.current[currentStep.id]
      ) {
        stepVoiceRetryRef.current[currentStep.id] = true;
        setIsWaitingForVoiceRetry(true);
      }
      if (!hasStarted && (reason === "blocked" || reason === "error") && shouldUseEnglishTtsVoice) {
        const retryCount = voiceAutoRetryRef.current[voiceVisitSignature] ?? 0;
        if (retryCount < 1) {
          voiceAutoRetryRef.current[voiceVisitSignature] = retryCount + 1;
          window.setTimeout(() => {
            if (speechRunIdRef.current !== speechRunId) return;
            setVoiceReplayRequest((current) => current + 1);
          }, 260);
        }
      }
      if (import.meta.env.DEV && reason !== "end" && !isIntentionalInterrupt) {
        const detailSuffix = detail ? ` (${detail})` : "";
        console.warn(`[onboarding] Tour voice ${reason} on step "${currentStep.id}"${detailSuffix}.`);
      }
    };

    const attemptSpeak = () => {
      if (isDisposed || speechRunIdRef.current !== speechRunId) return;
      if (shouldUseRecordedVoice && recordedVoiceSrc) {
        const audio = new Audio(recordedVoiceSrc);
        recordedAudioRef.current = audio;
        audio.preload = "auto";

        const handlePlay = () => {
          if (speechRunIdRef.current !== speechRunId || recordedAudioRef.current !== audio) return;
          if (hasStarted) return;
          lastVoiceVisitSignatureRef.current = voiceVisitSignature;
          hasStarted = true;
          if (startGuardTimeout !== null) {
            window.clearTimeout(startGuardTimeout);
            startGuardTimeout = null;
          }
          clearVoiceUnlockTimeout();
          voiceUnlockTimeoutRef.current = window.setTimeout(() => {
            if (speechRunIdRef.current !== speechRunId) return;
            finishVoice("blocked", "timeout");
          }, TOUR_VOICE_UNLOCK_TIMEOUT_MS);
          setIsSpeaking(true);
          setIsWaitingForVoiceRetry(false);
          setTourVoiceStatus("speaking");
          if (import.meta.env.DEV) {
            console.debug(`[onboarding] Tour recorded voice started on step "${currentStep.id}".`);
          }
        };

        const handleEnded = () => finishVoice("end");
        const handleError = () => finishVoice("error", "audio-error");

        audio.addEventListener("play", handlePlay);
        audio.addEventListener("ended", handleEnded);
        audio.addEventListener("error", handleError);

        const playPromise = audio.play();
        if (playPromise) {
          void playPromise.catch((error: unknown) => {
            const reason = error instanceof Error ? error.message : "audio-play-failed";
            finishVoice("error", reason);
          });
        }

        startGuardTimeout = window.setTimeout(() => {
          if (isDisposed || speechRunIdRef.current !== speechRunId || hasStarted) return;
          finishVoice("blocked");
        }, 1400);
        return;
      }

      const speechToken = speakText(voiceText, i18n.language.startsWith("en") ? "en-US" : "vi-VN", {
        channel: "tour",
        onEnd: () => finishVoice("end"),
        onError: (reason) => finishVoice("error", reason),
        onStart: () => {
          if (speechRunIdRef.current !== speechRunId) return;
          if (activeSpeechTokenRef.current !== 0 && activeSpeechTokenRef.current !== speechToken) return;
          if (hasStarted) return;
          lastVoiceVisitSignatureRef.current = voiceVisitSignature;
          hasStarted = true;
          if (startGuardTimeout !== null) {
            window.clearTimeout(startGuardTimeout);
            startGuardTimeout = null;
          }
          clearVoiceUnlockTimeout();
          voiceUnlockTimeoutRef.current = window.setTimeout(() => {
            if (speechRunIdRef.current !== speechRunId) return;
            finishVoice("blocked", "timeout");
          }, TOUR_VOICE_UNLOCK_TIMEOUT_MS);
          setIsSpeaking(true);
          setIsWaitingForVoiceRetry(false);
          setTourVoiceStatus("speaking");
          if (import.meta.env.DEV) {
            console.debug(`[onboarding] Tour voice started on step "${currentStep.id}".`);
          }
        },
        pitch: i18n.language.startsWith("en") ? 1.14 : 1.1,
        rate: 1.01,
        volume: 1,
      });
      activeSpeechTokenRef.current = speechToken;

      startGuardTimeout = window.setTimeout(() => {
        if (isDisposed || speechRunIdRef.current !== speechRunId || hasStarted) return;
        finishVoice("blocked");
      }, 1400);
    };

    if (shouldUseRecordedVoice) {
      window.requestAnimationFrame(() => {
        attemptSpeak();
      });
    } else {
      preloadVoices(() => {
        if (isDisposed || speechRunIdRef.current !== speechRunId) return;
        window.requestAnimationFrame(() => {
          attemptSpeak();
        });
      });
    }

    return () => {
      isDisposed = true;
      if (startGuardTimeout !== null) {
        window.clearTimeout(startGuardTimeout);
      }
      clearVoiceUnlockTimeout();
    };
  }, [
    clearVoiceUnlockTimeout,
    currentStepId,
    i18n.language,
    isOpen,
    isPreparingStep,
    isVoiceSupported,
    recordedVoiceSrc,
    shouldUseEnglishTtsVoice,
    shouldUseRecordedVoice,
    stepVisitKey,
    stopCurrentTourVoice,
    unlockTourVoice,
    voiceEnabled,
    voiceVisitSignature,
    voiceReplayRequest,
    voiceText,
  ]);

  useEffect(() => {
    if (!isOpen || !isWaitingForVoiceRetry) return undefined;

    const retryVoice = () => {
      setIsWaitingForVoiceRetry(false);
      setVoiceReplayRequest((current) => current + 1);
    };

    window.addEventListener("pointerdown", retryVoice, true);
    window.addEventListener("keydown", retryVoice, true);
    return () => {
      window.removeEventListener("pointerdown", retryVoice, true);
      window.removeEventListener("keydown", retryVoice, true);
    };
  }, [isOpen, isWaitingForVoiceRetry]);

  useEffect(() => {
    if (!isOpen || !isTargetStep || !floatingPanelStyle) {
      if (floatingPanelFrameRef.current !== null) {
        window.cancelAnimationFrame(floatingPanelFrameRef.current);
        floatingPanelFrameRef.current = null;
      }
      if (floatingPanelRef.current) {
        floatingPanelRef.current.style.transform = "";
      }
      return undefined;
    }

    const clampFloatingPanel = () => {
      const element = floatingPanelRef.current;
      if (!element) return;

      const rect = element.getBoundingClientRect();
      const margin = isMobile ? 10 : 14;
      const gap = isMobile ? 10 : 16;
      const targetRect: RectBox | null = targetBox
        ? {
            bottom: targetBox.top + targetBox.height,
            left: targetBox.left,
            right: targetBox.left + targetBox.width,
            top: targetBox.top,
          }
        : null;

      const clampLeft = (value: number) => Math.max(margin, Math.min(window.innerWidth - rect.width - margin, value));
      const clampTop = (value: number) => Math.max(margin, Math.min(window.innerHeight - rect.height - margin, value));
      const baseLeft = rect.left;
      const baseTop = rect.top;
      const candidates = targetRect
        ? [
            {
              left: clampLeft(targetRect.left + (targetRect.right - targetRect.left) / 2 - rect.width / 2),
              top: clampTop(targetRect.bottom + gap),
            },
            {
              left: clampLeft(targetRect.left + (targetRect.right - targetRect.left) / 2 - rect.width / 2),
              top: clampTop(targetRect.top - rect.height - gap),
            },
            {
              left: clampLeft(targetRect.right + gap),
              top: clampTop(targetRect.top + (targetRect.bottom - targetRect.top) / 2 - rect.height / 2),
            },
            {
              left: clampLeft(targetRect.left - rect.width - gap),
              top: clampTop(targetRect.top + (targetRect.bottom - targetRect.top) / 2 - rect.height / 2),
            },
          ]
        : [{ left: clampLeft(baseLeft), top: clampTop(baseTop) }];

      const scoredCandidates = candidates
        .map((candidate) => {
          const candidateRect: RectBox = {
            bottom: candidate.top + rect.height,
            left: candidate.left,
            right: candidate.left + rect.width,
            top: candidate.top,
          };
          return {
            ...candidate,
            distance: Math.abs(candidate.left - baseLeft) + Math.abs(candidate.top - baseTop),
            overlaps: targetRect ? boxesOverlap(candidateRect, targetRect) : false,
          };
        })
        .sort((a, b) => (a.overlaps === b.overlaps ? a.distance - b.distance : Number(a.overlaps) - Number(b.overlaps)));

      const bestCandidate = scoredCandidates[0];
      const shiftX = bestCandidate.left - rect.left;
      const shiftY = bestCandidate.top - rect.top;
      element.style.transform = shiftX !== 0 || shiftY !== 0 ? `translate(${shiftX}px, ${shiftY}px)` : "";
    };

    const scheduleClampFloatingPanel = () => {
      if (floatingPanelFrameRef.current !== null) return;
      floatingPanelFrameRef.current = window.requestAnimationFrame(() => {
        floatingPanelFrameRef.current = null;
        clampFloatingPanel();
      });
    };

    scheduleClampFloatingPanel();
    window.addEventListener("resize", scheduleClampFloatingPanel);
    window.addEventListener("scroll", scheduleClampFloatingPanel, true);

    return () => {
      if (floatingPanelFrameRef.current !== null) {
        window.cancelAnimationFrame(floatingPanelFrameRef.current);
        floatingPanelFrameRef.current = null;
      }
      window.removeEventListener("resize", scheduleClampFloatingPanel);
      window.removeEventListener("scroll", scheduleClampFloatingPanel, true);
      if (floatingPanelRef.current) {
        floatingPanelRef.current.style.transform = "";
      }
    };
  }, [
    floatingPanelStyle,
    isMobile,
    isOpen,
    isTargetStep,
    targetBox?.height,
    targetBox?.left,
    targetBox?.top,
    targetBox?.width,
  ]);

  useEffect(() => {
    if (!canMountFloatingTutor) {
      setFloatingTutorSafety("safe");
      return undefined;
    }

    if (!shouldRenderFloatingTutor || !tutorGuideStyle) {
      if (floatingTutorRef.current) {
        floatingTutorRef.current.style.transform = "";
      }
      setFloatingTutorSafety("safe");
      return undefined;
    }

    const clampFloatingTutor = () => {
      const element = floatingTutorRef.current;
      if (!element) return;

      const rect = element.getBoundingClientRect();
      const margin = 12;
      let shiftX = 0;
      let shiftY = 0;

      if (rect.left < margin) {
        shiftX += margin - rect.left;
      } else if (rect.right > window.innerWidth - margin) {
        shiftX -= rect.right - (window.innerWidth - margin);
      }

      if (rect.top < margin) {
        shiftY += margin - rect.top;
      } else if (rect.bottom > window.innerHeight - margin) {
        shiftY -= rect.bottom - (window.innerHeight - margin);
      }

      element.style.transform = shiftX !== 0 || shiftY !== 0 ? `translate(${shiftX}px, ${shiftY}px)` : "";

      const adjustedRect: RectBox = {
        bottom: rect.bottom + shiftY,
        left: rect.left + shiftX,
        right: rect.right + shiftX,
        top: rect.top + shiftY,
      };
      const panelRect: RectBox | null = floatingPanelStyle
        ? {
            bottom: floatingPanelStyle.top + (isMobile ? 300 : 380),
            left: floatingPanelStyle.left,
            right: floatingPanelStyle.left + floatingPanelStyle.width,
            top: floatingPanelStyle.top,
          }
        : null;
      const targetRect: RectBox | null = targetBox
        ? {
            bottom: targetBox.top + targetBox.height,
            left: targetBox.left,
            right: targetBox.left + targetBox.width,
            top: targetBox.top,
          }
        : null;
      const dialogButtons = Array.from(document.querySelectorAll('[role="dialog"] button'));
      const skipVoiceButton = dialogButtons.find((button) => button.textContent?.includes("Bỏ qua giọng đọc"));
      const closeButton = dialogButtons.find((button) => button.getAttribute("aria-label")?.includes("Đóng"));
      const nextStepButton = dialogButtons.find((button) => button.textContent?.includes("Tiếp theo") || button.textContent?.includes("Bắt đầu hướng dẫn") || button.textContent?.includes("Hoàn tất"));
      const backStepButton = dialogButtons.find((button) => button.textContent?.includes("Quay lại"));
      const protectedRects = [
        panelRect,
        targetRect,
        skipVoiceButton?.getBoundingClientRect(),
        closeButton?.getBoundingClientRect(),
        nextStepButton?.getBoundingClientRect(),
        backStepButton?.getBoundingClientRect(),
      ]
        .filter(Boolean)
        .map((box) => ({
          bottom: box!.bottom,
          left: box!.left,
          right: box!.right,
          top: box!.top,
        }));
      const isInsideViewport =
        adjustedRect.left >= margin &&
        adjustedRect.top >= margin &&
        adjustedRect.right <= window.innerWidth - margin &&
        adjustedRect.bottom <= window.innerHeight - margin;
      const overlapsProtectedRect = protectedRects.some((box) => boxesOverlap(adjustedRect, box));
      setFloatingTutorSafety((current) => {
        const nextSafety = isInsideViewport && !overlapsProtectedRect ? "safe" : "unsafe";
        return current === nextSafety ? current : nextSafety;
      });
    };

    const scheduleClampFloatingTutor = () => {
      if (floatingTutorFrameRef.current !== null) return;
      floatingTutorFrameRef.current = window.requestAnimationFrame(() => {
        floatingTutorFrameRef.current = null;
        clampFloatingTutor();
      });
    };

    scheduleClampFloatingTutor();
    window.addEventListener("resize", scheduleClampFloatingTutor);
    window.addEventListener("scroll", scheduleClampFloatingTutor, true);
    return () => {
      if (floatingTutorFrameRef.current !== null) {
        window.cancelAnimationFrame(floatingTutorFrameRef.current);
        floatingTutorFrameRef.current = null;
      }
      window.removeEventListener("resize", scheduleClampFloatingTutor);
      window.removeEventListener("scroll", scheduleClampFloatingTutor, true);
      if (floatingTutorRef.current) {
        floatingTutorRef.current.style.transform = "";
      }
    };
  }, [
    currentStepId,
    canMountFloatingTutor,
    floatingPanelStyle,
    shouldRenderFloatingTutor,
    stepIndex,
    targetBox?.height,
    targetBox?.left,
    targetBox?.top,
    targetBox?.width,
    tutorGuideStyle?.avatarLeft,
    tutorGuideStyle?.avatarTop,
    tutorGuideStyle?.bubbleLeft,
    tutorGuideStyle?.bubbleTop,
    tutorGuideStyle?.bubbleWidth,
    tutorGuideStyle,
  ]);

  useEffect(() => {
    if (!isOpen) return undefined;

    const refreshTargetBox = () => {
      if (targetRefreshFrameRef.current !== null) return;
      targetRefreshFrameRef.current = window.requestAnimationFrame(() => {
        targetRefreshFrameRef.current = null;
        const target = findVisibleTarget(stepSelectors.preferred) ?? findVisibleTarget(stepSelectors.alternate);
        setTargetBox(getTargetBox(target));
      });
    };

    refreshTargetBox();
    window.addEventListener("resize", refreshTargetBox);
    window.addEventListener("scroll", refreshTargetBox, true);

    return () => {
      if (targetRefreshFrameRef.current !== null) {
        window.cancelAnimationFrame(targetRefreshFrameRef.current);
        targetRefreshFrameRef.current = null;
      }
      window.removeEventListener("resize", refreshTargetBox);
      window.removeEventListener("scroll", refreshTargetBox, true);
    };
  }, [isOpen, stepSelectors]);

  useEffect(() => {
    if (!isOpen) return undefined;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        closeTutorial();
      }
      if (event.key === "Enter" || event.key === "ArrowRight") {
        event.preventDefault();
        if (!canMoveForward || isVoiceLocked) return;
        moveToStep(stepIndex + 1);
      }
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        if (isVoiceLocked) return;
        moveToStep(stepIndex - 1);
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [canMoveForward, isOpen, isVoiceLocked, stepIndex]);

  useEffect(() => {
    if (!isOpen || typeof document === "undefined") return undefined;

    const isInsideTourUi = (target: EventTarget | null) => (
      target instanceof Element &&
      (target.closest('[role="dialog"]') !== null || target.closest('[data-tour-floating-tutor="true"]') !== null)
    );

    const blockBackgroundPointer = (event: Event) => {
      if (isInsideTourUi(event.target)) return;
      event.preventDefault();
      event.stopPropagation();
    };

    const blockBackgroundKeyboard = (event: KeyboardEvent) => {
      if (isInsideTourUi(event.target)) return;
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      event.stopPropagation();
    };

    document.addEventListener("pointerdown", blockBackgroundPointer, true);
    document.addEventListener("click", blockBackgroundPointer, true);
    document.addEventListener("submit", blockBackgroundPointer, true);
    document.addEventListener("keydown", blockBackgroundKeyboard, true);

    return () => {
      document.removeEventListener("pointerdown", blockBackgroundPointer, true);
      document.removeEventListener("click", blockBackgroundPointer, true);
      document.removeEventListener("submit", blockBackgroundPointer, true);
      document.removeEventListener("keydown", blockBackgroundKeyboard, true);
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || typeof document === "undefined") return undefined;

    const { body, documentElement } = document;
    const previousBodyWidth = body.style.width;
    const previousBodyOverflow = body.style.overflow;
    const previousBodyOverscroll = body.style.overscrollBehavior;
    const previousHtmlOverflow = documentElement.style.overflow;
    const previousHtmlOverscroll = documentElement.style.overscrollBehavior;
    const blockedKeys = new Set(["PageUp", "PageDown", "Home", "End"]);
    const preventPointerScroll = (event: Event) => {
      if (event.target instanceof Element && event.target.closest('[data-tour-scroll-container="true"]')) return;
      event.preventDefault();
    };
    const preventKeyboardScroll = (event: KeyboardEvent) => {
      if (blockedKeys.has(event.key)) event.preventDefault();
    };

    body.style.width = "100%";
    body.style.overflow = "hidden";
    body.style.overscrollBehavior = "none";
    documentElement.style.overflow = "hidden";
    documentElement.style.overscrollBehavior = "none";
    window.addEventListener("wheel", preventPointerScroll, { passive: false });
    window.addEventListener("touchmove", preventPointerScroll, { passive: false });
    document.addEventListener("keydown", preventKeyboardScroll);

    return () => {
      body.style.width = previousBodyWidth;
      body.style.overflow = previousBodyOverflow;
      body.style.overscrollBehavior = previousBodyOverscroll;
      documentElement.style.overflow = previousHtmlOverflow;
      documentElement.style.overscrollBehavior = previousHtmlOverscroll;
      window.removeEventListener("wheel", preventPointerScroll);
      window.removeEventListener("touchmove", preventPointerScroll);
      document.removeEventListener("keydown", preventKeyboardScroll);
      stopCurrentTourVoice();
    };
  }, [isOpen, stopCurrentTourVoice]);

  if (typeof document === "undefined") {
    return null;
  }

  const floatingTutorPortal = canMountFloatingTutor
    ? createPortal(
        <div
          className="pointer-events-none fixed z-[100003]"
          data-tour-floating-tutor="true"
          ref={floatingTutorRef}
          style={{ visibility: isOpen && showFloatingTutor ? "visible" : "hidden" }}
        >
          <div
            className="absolute rounded-[20px] border border-violet-300/24 bg-[linear-gradient(180deg,rgba(8,13,27,0.95),rgba(15,23,42,0.95))] px-4 py-3 text-white shadow-[0_18px_36px_rgba(15,23,42,0.34)] backdrop-blur-md"
            style={{
              left: floatingTutorRenderStyle.bubbleLeft,
              top: floatingTutorRenderStyle.bubbleTop,
              width: floatingTutorRenderStyle.bubbleWidth,
            }}
          >
            <p className="text-[10px] font-black uppercase tracking-[0.18em] text-violet-200">
              {t("tutor.label")}
            </p>
            <p className="mt-1.5 text-sm font-semibold leading-6 text-slate-100">{currentHint}</p>
            <div
              className="absolute -bottom-1.5 h-3 w-3 -translate-x-1/2 rotate-45 border-b border-r border-violet-300/24 bg-slate-950/95"
              style={{ left: floatingTutorRenderStyle.bubblePointerLeft ?? floatingTutorRenderStyle.bubbleWidth / 2 }}
            />
          </div>
          <div
            className="absolute h-20 w-20 rounded-full bg-violet-400/20 blur-3xl"
            style={{
              left: floatingTutorRenderStyle.avatarLeft + 10,
              top: floatingTutorRenderStyle.avatarTop + 36,
            }}
          />
          <div
            className="absolute origin-bottom"
            style={{
              left: floatingTutorRenderStyle.avatarLeft,
              top: floatingTutorRenderStyle.avatarTop,
              transform: `scale(${floatingTutorRenderStyle.avatarScale ?? (isMobile ? 0.66 : 0.72)})`,
            }}
          >
            <TutorAvatar
              emotion="encourage"
              isSpeaking={isSpeaking}
              live2dActive={isOpen && showFloatingTutor}
              reducedMotion
              showBadge={false}
              size="default"
            />
          </div>
        </div>,
        document.body,
      )
    : null;

  if (!isOpen || !currentStep) {
    return floatingTutorPortal;
  }

  const CurrentStepIcon = getStepIcon(currentStep.id);
  const featureListKeys = [
    "onboarding.featureQuiz",
    "onboarding.featureRewards",
    "onboarding.featureBuddy",
    "onboarding.featureProgress",
  ];
  const voiceStatusLabel = isVoiceLocked ? t("onboarding.voiceGuiding") : t("onboarding.voiceReady");

  const overlay = (
    <div className="fixed inset-0 z-[100002] pointer-events-none">
      <svg aria-hidden="true" className="absolute inset-0 h-full w-full pointer-events-none">
        <defs>
          <mask id={`onboarding-tour-mask-${runId}-${stepIndex}`}>
            <rect fill="white" height="100%" width="100%" x="0" y="0" />
            {targetBox ? (
              <rect
                fill="black"
                height={targetBox.height}
                rx="28"
                ry="28"
                width={targetBox.width}
                x={targetBox.left}
                y={targetBox.top}
              />
            ) : null}
          </mask>
        </defs>
        <rect
          fill={isTargetStep ? "rgba(2, 6, 23, 0.32)" : "rgba(2, 6, 23, 0.44)"}
          height="100%"
          mask={`url(#onboarding-tour-mask-${runId}-${stepIndex})`}
          width="100%"
          x="0"
          y="0"
        />
      </svg>

      {targetBox ? (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute rounded-[2rem] bg-[radial-gradient(circle,rgba(255,255,255,0.22),rgba(196,181,253,0.10)_48%,transparent_72%)] blur-xl transition-all duration-300"
            style={{
              height: targetBox.height + 42,
              left: targetBox.left - 21,
              top: targetBox.top - 21,
              width: targetBox.width + 42,
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute rounded-[1.75rem] border-[3px] border-violet-300 bg-white/[0.05] shadow-[0_0_0_8px_rgba(139,92,246,0.12),0_0_0_1px_rgba(255,255,255,0.3)_inset,0_0_42px_rgba(167,139,250,0.38)] transition-all duration-300"
            style={{
              height: targetBox.height,
              left: targetBox.left,
              top: targetBox.top,
              width: targetBox.width,
            }}
          />
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute rounded-[1.9rem] border-2 border-violet-300/70 opacity-60 ${reducedMotion ? "" : "animate-ping"}`}
            style={{
              height: targetBox.height + 18,
              left: targetBox.left - 9,
              top: targetBox.top - 9,
              width: targetBox.width + 18,
              animationDuration: reducedMotion ? undefined : "1.8s",
            }}
          />
        </>
      ) : null}

      <div className="absolute inset-0">
        <div className="flex min-h-full items-end justify-center px-3 py-4 sm:px-4 lg:items-center lg:justify-start lg:px-8 lg:py-8">
          <div className="w-full max-w-[1320px]">
            {isTargetStep && floatingPanelStyle ? (
              <section
                aria-live="polite"
                className="pointer-events-auto fixed z-[100003] overflow-visible"
                data-tour-scroll-container="true"
                ref={floatingPanelRef}
                role="dialog"
                style={{
                  left: floatingPanelStyle.left,
                  top: floatingPanelStyle.top,
                  width: floatingPanelStyle.width,
                }}
              >
                <div className="relative overflow-hidden rounded-[26px] border border-violet-300/20 bg-[linear-gradient(180deg,rgba(10,14,29,0.94),rgba(11,18,32,0.97))] text-white shadow-[0_24px_70px_rgba(15,23,42,0.62)] backdrop-blur-lg">
                  <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(168,85,247,0.16),transparent_42%)]" />
                  <div className="relative p-5">
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <div className="inline-flex items-center gap-2 rounded-full border border-violet-300/20 bg-white/6 px-3 py-1 text-[11px] font-black uppercase tracking-[0.18em] text-violet-200">
                          <Sparkles size={14} />
                          {t("onboarding.tutorialLabel")}
                        </div>
                        <p className="mt-4 text-sm font-semibold text-violet-100/78">
                          {t("onboarding.stepCount", { current: stepIndex + 1, total: visibleSteps.length })}
                        </p>
                        <h2 className="mt-2 max-w-[9ch] text-[2rem] font-black leading-[1.05] text-white">
                          {t(currentStep.titleKey)}
                        </h2>
                      </div>
                      <button
                        aria-label={t("onboarding.close")}
                        className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/10 bg-white/6 text-violet-100 transition hover:bg-white/12"
                        onClick={closeTutorial}
                        type="button"
                      >
                        <X size={20} />
                      </button>
                    </div>

                    <p className="mt-4 text-[15px] leading-7 text-slate-200/92">{t(currentStep.messageKey)}</p>

                    <div className="mt-4 flex items-start gap-3 rounded-[22px] border border-violet-300/18 bg-violet-400/[0.06] px-4 py-3.5">
                      <div className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-violet-500/18 text-violet-200">
                        <CurrentStepIcon size={18} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[11px] font-black uppercase tracking-[0.16em] text-violet-200">
                          {t("onboarding.nowShowing")}
                        </p>
                        <p className="mt-1.5 text-sm leading-6 text-slate-100">
                          {isPreparingStep
                            ? t("onboarding.loadingTarget")
                            : isTargetMissingFallback
                              ? t("onboarding.fallbackMessage")
                              : t("onboarding.highlightMessage")}
                        </p>
                      </div>
                    </div>

                    {shouldUseVoice ? (
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-white/[0.045] px-3.5 py-2.5">
                        <div className="flex min-w-0 items-center gap-2 text-xs font-semibold text-slate-200/88">
                          {isVoiceLocked ? (
                            <LoaderCircle className="shrink-0 animate-spin text-violet-200" size={14} />
                          ) : (
                            <AudioLines className="shrink-0 text-violet-200" size={14} />
                          )}
                          <span>{voiceStatusLabel}</span>
                        </div>
                        <button
                          aria-label={t("onboarding.skipVoiceAria")}
                          className="inline-flex h-8 items-center justify-center gap-1 rounded-full border border-white/10 px-3 text-xs font-semibold text-slate-200 transition hover:bg-white/8"
                          onClick={skipCurrentStepVoice}
                          type="button"
                        >
                          <VolumeX size={13} />
                          {t("onboarding.skipVoice")}
                        </button>
                      </div>
                    ) : null}

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
                      <button
                        className="text-sm font-semibold text-slate-300 transition hover:text-white"
                        onClick={closeTutorial}
                        type="button"
                      >
                        {t("onboarding.skip")}
                      </button>

                      <div className="ml-auto flex flex-wrap items-center gap-2">
                        {stepIndex > 0 ? (
                          <button
                            className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl border border-slate-700 bg-slate-800/75 px-4 text-sm font-semibold text-slate-300 transition hover:bg-slate-700/80 hover:text-white disabled:cursor-not-allowed disabled:opacity-45"
                            disabled={!canMoveBackward}
                            onClick={() => moveToStep(stepIndex - 1)}
                            type="button"
                          >
                            <ArrowLeft size={16} />
                            {t("onboarding.previous")}
                          </button>
                        ) : null}
                        <button
                          className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-[linear-gradient(135deg,#8b5cf6,#6d28d9)] px-5 text-sm font-black text-white shadow-[0_18px_36px_rgba(124,58,237,0.32)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
                          disabled={!canMoveForward || isVoiceLocked}
                          onClick={() => moveToStep(stepIndex + 1)}
                          type="button"
                        >
                          {isLastStep ? (
                            <>
                              <CheckCircle2 size={16} />
                              {t("onboarding.finish")}
                            </>
                          ) : (
                            <>
                              {t("onboarding.next")}
                              <ArrowRight size={16} />
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </section>
            ) : null}

            <div className="flex flex-col gap-4 lg:max-w-[760px] lg:flex-row lg:items-end lg:gap-5">
              <section
                aria-live="polite"
                className={`pointer-events-auto relative w-full max-w-[540px] overflow-hidden rounded-[28px] border border-violet-300/18 bg-[linear-gradient(180deg,rgba(10,14,29,0.90),rgba(11,18,32,0.95))] text-white shadow-[0_24px_70px_rgba(15,23,42,0.58)] backdrop-blur-lg ${isTargetStep ? "opacity-0 pointer-events-none" : ""}`}
                data-tour-scroll-container="true"
                role="dialog"
              >
                <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(168,85,247,0.14),transparent_40%)]" />

                <div className="relative p-5 sm:p-6">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <div className="inline-flex items-center gap-2 rounded-full border border-violet-300/20 bg-white/6 px-3 py-1 text-[11px] font-black uppercase tracking-[0.18em] text-violet-200">
                        <Sparkles size={14} />
                        {t("onboarding.tutorialLabel")}
                      </div>
                      <p className="mt-4 text-sm font-semibold text-violet-100/78">
                        {t("onboarding.stepCount", { current: stepIndex + 1, total: visibleSteps.length })}
                      </p>
                      <h2 className="mt-2 max-w-[10ch] text-[2.15rem] font-black leading-[1.04] text-white sm:text-[2.45rem]">
                        {t(currentStep.titleKey)}
                      </h2>
                    </div>
                    <button
                      aria-label={t("onboarding.close")}
                      className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/10 bg-white/6 text-violet-100 transition hover:bg-white/12"
                      onClick={closeTutorial}
                      type="button"
                    >
                      <X size={20} />
                    </button>
                  </div>

                  <div className="mt-4 max-w-[460px]">
                    <p className="text-[15px] leading-7 text-slate-200/92 sm:text-base">
                      {t(currentStep.messageKey)}
                    </p>

                    {shouldUseVoice ? (
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-white/[0.045] px-3.5 py-2.5">
                        <div className="flex min-w-0 items-center gap-2 text-xs font-semibold text-slate-200/88">
                          {isVoiceLocked ? (
                            <LoaderCircle className="shrink-0 animate-spin text-violet-200" size={14} />
                          ) : (
                            <AudioLines className="shrink-0 text-violet-200" size={14} />
                          )}
                          <span>{voiceStatusLabel}</span>
                        </div>
                        <button
                          aria-label={t("onboarding.skipVoiceAria")}
                          className="inline-flex h-8 items-center justify-center gap-1 rounded-full border border-white/10 px-3 text-xs font-semibold text-slate-200 transition hover:bg-white/8"
                          onClick={skipCurrentStepVoice}
                          type="button"
                        >
                          <VolumeX size={13} />
                          {t("onboarding.skipVoice")}
                        </button>
                      </div>
                    ) : null}

                    {isIntroStep ? (
                      <div className="mt-4 grid gap-2 sm:grid-cols-2">
                        {featureListKeys.map((key) => (
                          <div
                            className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.045] px-3.5 py-3 text-sm font-semibold text-slate-100/92"
                            key={key}
                          >
                            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-violet-400/14 text-violet-200">
                              <Sparkles size={14} />
                            </span>
                            <span>{t(key)}</span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="mt-4 flex max-w-[460px] items-start gap-3 rounded-[22px] border border-white/10 bg-white/[0.045] px-4 py-3.5">
                        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-violet-500/18 text-violet-200">
                          <CurrentStepIcon size={18} />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[11px] font-black uppercase tracking-[0.16em] text-violet-200">
                            {t("onboarding.nowShowing")}
                          </p>
                          <p className="mt-1.5 text-sm leading-6 text-slate-200/88">
                            {isPreparingStep
                              ? t("onboarding.loadingTarget")
                              : isTargetMissingFallback
                                ? t("onboarding.fallbackMessage")
                                : t("onboarding.highlightMessage")}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
                    <button
                      className="text-sm font-semibold text-slate-300 transition hover:text-white"
                      onClick={closeTutorial}
                      type="button"
                    >
                      {t("onboarding.skip")}
                    </button>

                    <div className="ml-auto flex flex-wrap items-center gap-2">
                      {stepIndex > 0 ? (
                        <button
                          className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl border border-slate-700 bg-slate-800/75 px-4 text-sm font-semibold text-slate-300 transition hover:bg-slate-700/80 hover:text-white disabled:cursor-not-allowed disabled:opacity-45"
                          disabled={!canMoveBackward}
                          onClick={() => moveToStep(stepIndex - 1)}
                          type="button"
                        >
                          <ArrowLeft size={16} />
                          {t("onboarding.previous")}
                        </button>
                      ) : null}
                    <button
                      className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-[linear-gradient(135deg,#8b5cf6,#6d28d9)] px-5 text-sm font-black text-white shadow-[0_18px_36px_rgba(124,58,237,0.32)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
                      disabled={!canMoveForward || isVoiceLocked}
                      onClick={() => moveToStep(stepIndex + 1)}
                      type="button"
                    >
                        {isLastStep ? (
                          <>
                            <CheckCircle2 size={16} />
                            {t("onboarding.finish")}
                          </>
                        ) : (
                          <>
                            {isIntroStep ? t("onboarding.start") : t("onboarding.next")}
                            <ArrowRight size={16} />
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              </section>

              <div className={`pointer-events-none flex justify-center lg:justify-start ${isTargetStep ? "opacity-0" : ""}`}>
                <div className="relative w-[220px] sm:w-[240px]">
                  <div className="absolute left-3 top-0 max-w-[210px] rounded-[22px] border border-violet-300/24 bg-[linear-gradient(180deg,rgba(8,13,27,0.92),rgba(15,23,42,0.92))] px-4 py-3 text-white shadow-[0_18px_36px_rgba(15,23,42,0.34)] backdrop-blur-md">
                    <p className="text-[10px] font-black uppercase tracking-[0.18em] text-violet-200">
                      {t("tutor.label")}
                    </p>
                    <p className="mt-1.5 text-sm font-semibold leading-6 text-slate-100">
                      {currentHint}
                    </p>
                    <div className="absolute -bottom-1.5 left-8 h-3 w-3 rotate-45 border-b border-r border-violet-300/24 bg-slate-950/90" />
                  </div>
                  <div className="absolute bottom-2 left-10 h-24 w-24 rounded-full bg-violet-400/18 blur-3xl" />
                  <div className="pt-[104px] sm:pt-[112px] lg:pt-[96px]">
                    <div className="mx-auto flex justify-center">
                      <div className="origin-bottom scale-[0.86] sm:scale-[0.92] lg:scale-[0.96]">
                        <TutorAvatar
                          emotion="encourage"
                          isSpeaking={isSpeaking}
                          live2dActive={isOpen && !isTargetStep}
                          reducedMotion
                          showBadge={false}
                          size="default"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {!isTargetStep && shouldShowStepPreview ? (
              <section className="pointer-events-auto mt-3 w-full max-w-[540px] rounded-[24px] border border-violet-300/16 bg-slate-950/72 px-4 py-3 shadow-[0_18px_44px_rgba(15,23,42,0.34)] backdrop-blur-md">
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[11px] font-black uppercase tracking-[0.16em] text-violet-300">
                        {t("onboarding.previewLabel")}
                      </p>
                      <p className="mt-1 text-sm text-slate-300">
                        {t("onboarding.stepCount", { current: stepIndex + 1, total: visibleSteps.length })}
                      </p>
                    </div>

                    <div className="hidden items-center gap-1.5 md:flex">
                      {visibleSteps.map((step, index) => (
                        <span
                          className={`h-2 rounded-full transition-all ${index === stepIndex ? "w-7 bg-violet-300" : "w-2 bg-white/20"}`}
                          key={step.id}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {visibleSteps.map((step, index) => (
                      <button
                        className={`shrink-0 rounded-2xl px-3 py-2 text-xs font-black transition ${
                          index === stepIndex
                            ? "bg-violet-500/18 text-violet-100 ring-1 ring-violet-300/40"
                            : "bg-white/[0.045] text-slate-300 hover:bg-white/[0.08] hover:text-white"
                        }`}
                        disabled={isVoiceLocked}
                        key={step.id}
                        onClick={() => moveToStep(index)}
                        type="button"
                      >
                        {index + 1}. {t(step.titleKey)}
                      </button>
                    ))}
                  </div>
                </div>
              </section>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {createPortal(overlay, document.body)}
      {floatingTutorPortal}
    </>
  );
}
