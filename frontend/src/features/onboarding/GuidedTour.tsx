import {
  ArrowLeft,
  ArrowRight,
  BookOpenCheck,
  CheckCircle2,
  Clock3,
  Coins,
  House,
  ShoppingBag,
  Sparkles,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import { TutorAvatar } from "../../components/tutor/TutorAvatar";
import { speakText, stopSpeaking } from "../../services/speechService";
import {
  ONBOARDING_CLOSE_MOBILE_MENU_EVENT,
  ONBOARDING_OPEN_MOBILE_MENU_EVENT,
  ONBOARDING_START_QUIZ_SESSION_EVENT,
} from "./onboardingStorage";
import { HOME_ROUTE, type OnboardingStep } from "./onboardingSteps";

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

const TARGET_WAIT_MS = 1200;
const TARGET_POLL_MS = 100;
const VOICE_STORAGE_KEY = "study-buddy:tutor-voice-enabled";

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
  return null;
}

function waitForTarget(selector: string, signal: AbortSignal, timeoutMs: number | null = TARGET_WAIT_MS) {
  return new Promise<Element | null>((resolve) => {
    const startedAt = Date.now();

    const check = () => {
      if (signal.aborted) {
        resolve(null);
        return;
      }

      const target = findVisibleTarget(selector);
      if (target) {
        resolve(target);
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
  const panelWidth = isMobile ? Math.min(viewportWidth - 24, 360) : 460;

  if (stepId?.includes("pomodoro")) {
    return {
      left: isMobile ? 12 : 32,
      top: isMobile ? 12 : 32,
      width: panelWidth,
    };
  }

  if (stepId?.includes("quiz-screen")) {
    return {
      left: isMobile ? 12 : Math.max(24, viewportWidth - panelWidth - 32),
      top: isMobile ? 12 : Math.max(24, window.innerHeight - 390),
      width: panelWidth,
    };
  }

  if (stepId?.includes("coin")) {
    return {
      left: isMobile ? 12 : Math.max(24, viewportWidth - panelWidth - 32),
      top: isMobile ? 12 : 36,
      width: panelWidth,
    };
  }

  return {
    left: isMobile ? 12 : Math.max(24, viewportWidth - panelWidth - 32),
    top: isMobile ? 12 : 24,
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
    return {
      avatarLeft,
      avatarTop,
      avatarScale: isMobile ? 0.68 : 0.8,
      bubbleLeft,
      bubblePointerLeft: 28,
      bubbleTop,
      bubbleWidth,
    };
  }

  if (targetBox && stepId?.includes("quiz-screen")) {
    const avatarLeft = clampLeft(targetBox.left + targetBox.width - avatarWidth - 36, avatarWidth);
    const avatarTop = clampTop(targetBox.top + targetBox.height - avatarHeight - 30, avatarHeight);
    const bubbleLeft = clampLeft(avatarLeft - bubbleWidth - 14, bubbleWidth);
    const bubbleTop = clampTop(avatarTop + 14, bubbleHeight);
    return {
      avatarLeft,
      avatarTop,
      avatarScale: isMobile ? 0.66 : 0.78,
      bubbleLeft,
      bubblePointerLeft: bubbleWidth - 32,
      bubbleTop,
      bubbleWidth,
    };
  }

  if (targetBox && stepId?.includes("quiz")) {
    const avatarLeft = clampLeft(
      Math.min(targetBox.left + targetBox.width + 30, (panelStyle?.left ?? viewportWidth - margin) - avatarWidth - 34),
      avatarWidth,
    );
    const avatarTop = clampTop(targetBox.top + targetBox.height / 2 - avatarHeight / 2 + 14, avatarHeight);
    const bubbleLeft = clampLeft(avatarLeft - 18, bubbleWidth);
    const bubbleTop = clampTop(avatarTop - bubbleHeight + 18, bubbleHeight);
    return {
      avatarLeft,
      avatarTop,
      avatarScale: isMobile ? 0.68 : 0.82,
      bubbleLeft,
      bubblePointerLeft: Math.min(bubbleWidth - 28, 126),
      bubbleTop,
      bubbleWidth,
    };
  }

  if (targetBox && stepId?.includes("coin")) {
    const avatarLeft = clampLeft(
      Math.min(targetBox.left + targetBox.width / 2 - avatarWidth / 2, (panelStyle?.left ?? viewportWidth - margin) - avatarWidth - 44),
      avatarWidth,
    );
    const avatarTop = clampTop(targetBox.top + targetBox.height + 50, avatarHeight);
    const bubbleLeft = clampLeft(avatarLeft - bubbleWidth - 22, bubbleWidth);
    const bubbleTop = clampTop(avatarTop + 20, bubbleHeight);
    return {
      avatarLeft,
      avatarTop,
      avatarScale: isMobile ? 0.66 : 0.8,
      bubbleLeft,
      bubblePointerLeft: Math.min(bubbleWidth - 32, 94),
      bubbleTop,
      bubbleWidth,
    };
  }

  if (targetBox && stepId?.includes("store-buddy-room")) {
    const avatarLeft = clampLeft(targetBox.left + targetBox.width + 36, avatarWidth);
    const avatarTop = clampTop(targetBox.top + targetBox.height + 44, avatarHeight);
    const bubbleLeft = clampLeft(avatarLeft + avatarWidth + 20, bubbleWidth);
    const bubbleTop = clampTop(avatarTop + 12, bubbleHeight);
    return {
      avatarLeft,
      avatarTop,
      avatarScale: isMobile ? 0.68 : 0.82,
      bubbleLeft,
      bubblePointerLeft: 34,
      bubbleTop,
      bubbleWidth,
    };
  }

  if (stepId?.includes("pomodoro")) {
    const focusLeft = targetBox?.left ?? (isMobile ? 18 : Math.max(24, viewportWidth - 360));
    const focusTop = targetBox?.top ?? (isMobile ? 178 : 156);
    const focusWidth = targetBox?.width ?? (isMobile ? viewportWidth - 36 : 320);
    const avatarLeft = clampLeft(focusLeft + focusWidth - avatarWidth - 12, avatarWidth);
    const avatarTop = clampTop(focusTop + 92, avatarHeight);
    const bubbleLeft = clampLeft(avatarLeft - bubbleWidth - 16, bubbleWidth);
    const bubbleTop = clampTop(avatarTop + 10, bubbleHeight);
    return {
      avatarLeft,
      avatarTop,
      avatarScale: isMobile ? 0.68 : 0.8,
      bubbleLeft,
      bubblePointerLeft: bubbleWidth - 34,
      bubbleTop,
      bubbleWidth,
    };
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

  return {
    avatarLeft,
    avatarTop,
    avatarScale: isMobile ? 0.68 : 0.76,
    bubbleLeft,
    bubblePointerLeft: bubbleWidth / 2 - 6,
    bubbleTop,
    bubbleWidth,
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
  const shouldFollowTourRouteRef = useRef(false);
  const autoStepActionRef = useRef<Record<string, boolean>>({});
  const visibleSteps = useMemo(() => steps, [steps]);
  const currentStep = visibleSteps[stepIndex];
  const isLastStep = stepIndex === visibleSteps.length - 1;
  const activeTarget = isMobile && currentStep?.mobileTarget ? currentStep.mobileTarget : currentStep?.target;
  const shouldWaitForFirstTimeTarget = runMode === "first-time" && Boolean(activeTarget) && !currentStep?.optional;
  const canMoveForward = !shouldWaitForFirstTimeTarget || Boolean(targetBox) || isTargetMissingFallback;
  const voiceEnabled =
    typeof window !== "undefined" ? window.localStorage.getItem(VOICE_STORAGE_KEY) !== "false" : true;

  useEffect(() => {
    if (!isOpen || visibleSteps.length === 0) return;
    setStepIndex((current) => Math.min(current, visibleSteps.length - 1));
  }, [isOpen, visibleSteps.length]);

  function moveToStep(nextIndex: number) {
    if (nextIndex >= visibleSteps.length) {
      onClose(true);
      return;
    }
    if (nextIndex < 0) return;
    shouldFollowTourRouteRef.current = true;
    setIsTargetMissingFallback(false);
    setStepIndex(nextIndex);
  }

  function closeTutorial() {
    stopSpeaking();
    setIsSpeaking(false);
    onClose(false);
  }

  useEffect(() => {
    if (!isOpen) return;
    shouldFollowTourRouteRef.current = false;
    autoStepActionRef.current = {};
    setIsTargetMissingFallback(false);
    setTargetBox(null);
    setStepIndex(0);
  }, [isOpen, runId]);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(max-width: 1023px)");
    const syncViewport = () => setIsMobile(mediaQuery.matches);
    syncViewport();
    mediaQuery.addEventListener("change", syncViewport);
    return () => mediaQuery.removeEventListener("change", syncViewport);
  }, []);

  useEffect(() => {
    if (!isOpen || !currentStep) return undefined;

    const controller = new AbortController();

    async function prepareStep() {
      setIsPreparingStep(true);
      setTargetBox(null);
      setIsTargetMissingFallback(false);

      const nextRoute = currentStep.route ?? HOME_ROUTE;
      if (location.pathname !== nextRoute) {
        if (!shouldFollowTourRouteRef.current) {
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

      const shouldAutoOpenQuizSession =
        currentStep.id === "pomodoro" && !findVisibleTarget(activeTarget);
      const autoActionKey = `${runId}:${stepIndex}:${currentStep.id}`;
      if (shouldAutoOpenQuizSession && !autoStepActionRef.current[autoActionKey]) {
        autoStepActionRef.current[autoActionKey] = true;
        window.dispatchEvent(new CustomEvent(ONBOARDING_START_QUIZ_SESSION_EVENT));
        await new Promise((resolve) => window.setTimeout(resolve, 450));
      }

      const target = await waitForTarget(
        activeTarget,
        controller.signal,
        currentStep.waitMs ?? (shouldWaitForFirstTimeTarget ? Math.max(TARGET_WAIT_MS * 4, 4200) : TARGET_WAIT_MS),
      );
      if (controller.signal.aborted) return;

      if (!target) {
        const fallbackTarget = getStepFallbackTargetBox(currentStep.id, isMobile);
        if (fallbackTarget) {
          setTargetBox(fallbackTarget);
        }
        setIsTargetMissingFallback(true);
        setIsPreparingStep(false);
        return;
      }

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
  ]);

  useEffect(() => {
    if (!isOpen || !currentStep) return;

    stopSpeaking();
    setIsSpeaking(false);

    if (!voiceEnabled) return;

    const text = `${t(currentStep.titleKey)}. ${t(currentStep.messageKey)}`;
    speakText(text, i18n.language.startsWith("en") ? "en-US" : "vi-VN", {
      onEnd: () => setIsSpeaking(false),
      onError: () => setIsSpeaking(false),
      onStart: () => setIsSpeaking(true),
      pitch: i18n.language.startsWith("en") ? 1.14 : 1.1,
      rate: 1.01,
      volume: 1,
    });

    return () => {
      stopSpeaking();
      setIsSpeaking(false);
    };
  }, [currentStep, i18n.language, isOpen, t, voiceEnabled]);

  useEffect(() => {
    if (!isOpen) return undefined;

    const refreshTargetBox = () => {
      const target = findVisibleTarget(activeTarget);
      setTargetBox(getTargetBox(target));
    };

    window.addEventListener("resize", refreshTargetBox);
    window.addEventListener("scroll", refreshTargetBox, true);

    return () => {
      window.removeEventListener("resize", refreshTargetBox);
      window.removeEventListener("scroll", refreshTargetBox, true);
    };
  }, [activeTarget, isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        closeTutorial();
      }
      if (event.key === "Enter" || event.key === "ArrowRight") {
        event.preventDefault();
        if (!canMoveForward) return;
        moveToStep(stepIndex + 1);
      }
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        moveToStep(stepIndex - 1);
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [canMoveForward, isOpen, stepIndex]);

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
      stopSpeaking();
      setIsSpeaking(false);
    };
  }, [isOpen]);

  if (!isOpen || typeof document === "undefined" || !currentStep) {
    return null;
  }

  const CurrentStepIcon = getStepIcon(currentStep.id);
  const currentHint = t(getStepHintKey(currentStep.id));
  const isIntroStep = stepIndex === 0;
  const isTargetStep = Boolean(activeTarget) && !isIntroStep;
  const floatingPanelStyle = getFloatingPanelStyle(targetBox, isMobile, currentStep.id);
  const tutorGuideStyle = getTutorGuideStyle(targetBox, floatingPanelStyle, isMobile, currentStep.id);
  const featureListKeys = [
    "onboarding.featureQuiz",
    "onboarding.featureRewards",
    "onboarding.featureBuddy",
    "onboarding.featureProgress",
  ];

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
            className="pointer-events-none absolute animate-ping rounded-[1.9rem] border-2 border-violet-300/70 opacity-60"
            style={{
              height: targetBox.height + 18,
              left: targetBox.left - 9,
              top: targetBox.top - 9,
              width: targetBox.width + 18,
              animationDuration: "1.8s",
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
                            className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl border border-slate-700 bg-slate-800/75 px-4 text-sm font-semibold text-slate-300 transition hover:bg-slate-700/80 hover:text-white"
                            onClick={() => moveToStep(stepIndex - 1)}
                            type="button"
                          >
                            <ArrowLeft size={16} />
                            {t("onboarding.previous")}
                          </button>
                        ) : null}
                        <button
                          className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-[linear-gradient(135deg,#8b5cf6,#6d28d9)] px-5 text-sm font-black text-white shadow-[0_18px_36px_rgba(124,58,237,0.32)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
                          disabled={!canMoveForward}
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

            {isTargetStep && tutorGuideStyle ? (
              <div className="pointer-events-none fixed z-[100003]">
                <div
                  className="absolute rounded-[20px] border border-violet-300/24 bg-[linear-gradient(180deg,rgba(8,13,27,0.95),rgba(15,23,42,0.95))] px-4 py-3 text-white shadow-[0_18px_36px_rgba(15,23,42,0.34)] backdrop-blur-md"
                  style={{
                    left: tutorGuideStyle.bubbleLeft,
                    top: tutorGuideStyle.bubbleTop,
                    width: tutorGuideStyle.bubbleWidth,
                  }}
                >
                  <p className="text-[10px] font-black uppercase tracking-[0.18em] text-violet-200">
                    {t("tutor.label")}
                  </p>
                  <p className="mt-1.5 text-sm font-semibold leading-6 text-slate-100">{currentHint}</p>
                  <div
                    className="absolute -bottom-1.5 h-3 w-3 -translate-x-1/2 rotate-45 border-b border-r border-violet-300/24 bg-slate-950/95"
                    style={{ left: tutorGuideStyle.bubblePointerLeft ?? tutorGuideStyle.bubbleWidth / 2 }}
                  />
                </div>
                <div
                  className="absolute h-20 w-20 rounded-full bg-violet-400/20 blur-3xl"
                  style={{
                    left: tutorGuideStyle.avatarLeft + 10,
                    top: tutorGuideStyle.avatarTop + 36,
                  }}
                />
                <div
                  className="absolute origin-bottom"
                  style={{
                    left: tutorGuideStyle.avatarLeft,
                    top: tutorGuideStyle.avatarTop,
                    transform: `scale(${tutorGuideStyle.avatarScale ?? (isMobile ? 0.66 : 0.72)})`,
                  }}
                >
                  <TutorAvatar emotion="encourage" isSpeaking={isSpeaking} showBadge={false} size="default" />
                </div>
              </div>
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
                          className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl border border-slate-700 bg-slate-800/75 px-4 text-sm font-semibold text-slate-300 transition hover:bg-slate-700/80 hover:text-white"
                          onClick={() => moveToStep(stepIndex - 1)}
                          type="button"
                        >
                          <ArrowLeft size={16} />
                          {t("onboarding.previous")}
                        </button>
                      ) : null}
                      <button
                        className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-[linear-gradient(135deg,#8b5cf6,#6d28d9)] px-5 text-sm font-black text-white shadow-[0_18px_36px_rgba(124,58,237,0.32)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
                        disabled={!canMoveForward}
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
                        <TutorAvatar emotion="encourage" isSpeaking={isSpeaking} showBadge={false} size="default" />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <section className={`pointer-events-auto mt-3 w-full max-w-[540px] rounded-[24px] border border-violet-300/16 bg-slate-950/72 px-4 py-3 shadow-[0_18px_44px_rgba(15,23,42,0.34)] backdrop-blur-md ${isTargetStep ? "opacity-0 pointer-events-none" : ""}`}>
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
          </div>
        </div>
      </div>
    </div>
  );

  return createPortal(overlay, document.body);
}
