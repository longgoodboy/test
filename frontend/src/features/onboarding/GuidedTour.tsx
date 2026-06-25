import { ArrowLeft, ArrowRight, CheckCircle2, Sparkles, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import {
  ONBOARDING_CLOSE_MOBILE_MENU_EVENT,
  ONBOARDING_OPEN_MOBILE_MENU_EVENT,
} from "./onboardingStorage";
import { HOME_ROUTE, type OnboardingStep } from "./onboardingSteps";

type TargetBox = {
  height: number;
  left: number;
  top: number;
  width: number;
};

type TooltipPosition = {
  left: number;
  placement: "center" | "top" | "bottom";
  top: number;
};

const TARGET_WAIT_MS = 1200;
const TARGET_POLL_MS = 100;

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
  const padding = 10;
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

function getTooltipPosition(targetBox: TargetBox | null, preferredPlacement?: OnboardingStep["placement"]): TooltipPosition {
  const tooltipWidth = Math.min(420, window.innerWidth - 32);

  if (!targetBox || preferredPlacement === "center") {
    return {
      left: Math.max(16, (window.innerWidth - tooltipWidth) / 2),
      placement: "center",
      top: Math.max(72, window.innerHeight * 0.5 - 190),
    };
  }

  const belowTop = targetBox.top + targetBox.height + 18;
  const aboveTop = targetBox.top - 290;
  const fitsBelow = belowTop + 280 < window.innerHeight;
  const placement = preferredPlacement === "top" || (!fitsBelow && preferredPlacement !== "bottom") ? "top" : "bottom";
  const top = placement === "bottom" ? belowTop : Math.max(16, aboveTop);

  return {
    left: Math.min(Math.max(16, targetBox.left + targetBox.width / 2 - tooltipWidth / 2), window.innerWidth - tooltipWidth - 16),
    placement,
    top,
  };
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
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const [stepIndex, setStepIndex] = useState(0);
  const [targetBox, setTargetBox] = useState<TargetBox | null>(null);
  const [isPreparingStep, setIsPreparingStep] = useState(false);
  const [isTargetMissingFallback, setIsTargetMissingFallback] = useState(false);
  const [isMobile, setIsMobile] = useState(() => isMobileViewport());
  const shouldFollowTourRouteRef = useRef(false);
  const visibleSteps = useMemo(() => (isMobile ? steps : steps.filter((step) => step.id !== "mobile-menu")), [isMobile, steps]);
  const currentStep = visibleSteps[stepIndex];
  const isLastStep = stepIndex === visibleSteps.length - 1;
  const activeTarget = isMobile && currentStep?.mobileTarget ? currentStep.mobileTarget : currentStep?.target;
  const shouldWaitForFirstTimeTarget = runMode === "first-time" && Boolean(activeTarget) && !currentStep?.optional;
  const canMoveForward = !shouldWaitForFirstTimeTarget || Boolean(targetBox) || isTargetMissingFallback;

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

  useEffect(() => {
    if (!isOpen) return;
    shouldFollowTourRouteRef.current = false;
    setIsTargetMissingFallback(false);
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
          onClose(false);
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

      const target = await waitForTarget(
        activeTarget,
        controller.signal,
        currentStep.waitMs ?? (shouldWaitForFirstTimeTarget ? Math.max(TARGET_WAIT_MS * 4, 4200) : TARGET_WAIT_MS),
      );
      if (controller.signal.aborted) return;

      if (!target) {
        setIsTargetMissingFallback(true);
        setIsPreparingStep(false);
        return;
      }

      target.scrollIntoView({ block: "center", inline: "center", behavior: isMobile ? "auto" : "smooth" });
      window.setTimeout(() => {
        if (controller.signal.aborted) return;
        setIsTargetMissingFallback(false);
        setTargetBox(getTargetBox(target));
        setIsPreparingStep(false);
      }, isMobile ? 80 : 220);
    }

    void prepareStep();

    return () => {
      controller.abort();
    };
  }, [activeTarget, currentStep, isMobile, isOpen, location.pathname, navigate, onClose, shouldWaitForFirstTimeTarget, stepIndex]);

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
        onClose(false);
      }
      if (event.key === "ArrowRight") {
        if (!canMoveForward) return;
        moveToStep(stepIndex + 1);
      }
      if (event.key === "ArrowLeft") {
        moveToStep(stepIndex - 1);
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [canMoveForward, isOpen, onClose, stepIndex]);

  useEffect(() => {
    if (!isOpen || typeof document === "undefined") return undefined;

    const { body, documentElement } = document;
    const previousBodyOverscroll = body.style.overscrollBehavior;
    const previousHtmlOverscroll = documentElement.style.overscrollBehavior;
    const blockedKeys = new Set(["PageUp", "PageDown", "Home", "End"]);
    const preventPointerScroll = (event: Event) => {
      if (event.target instanceof Element && event.target.closest('[data-tour-scroll-container="true"]')) return;
      event.preventDefault();
    };
    const preventKeyboardScroll = (event: KeyboardEvent) => {
      if (blockedKeys.has(event.key)) event.preventDefault();
    };

    body.style.overscrollBehavior = "none";
    documentElement.style.overscrollBehavior = "none";
    window.addEventListener("wheel", preventPointerScroll, { passive: false });
    window.addEventListener("touchmove", preventPointerScroll, { passive: false });
    document.addEventListener("keydown", preventKeyboardScroll);

    return () => {
      body.style.overscrollBehavior = previousBodyOverscroll;
      documentElement.style.overscrollBehavior = previousHtmlOverscroll;
      window.removeEventListener("wheel", preventPointerScroll);
      window.removeEventListener("touchmove", preventPointerScroll);
      document.removeEventListener("keydown", preventKeyboardScroll);
    };
  }, [isOpen]);

  const tooltipPosition = useMemo(
    () => getTooltipPosition(targetBox, currentStep?.placement),
    [currentStep?.placement, targetBox],
  );
  const mobileTooltipAtTop = Boolean(targetBox && targetBox.top + targetBox.height / 2 > window.innerHeight / 2);

  if (!isOpen || typeof document === "undefined" || !currentStep || isPreparingStep) {
    return null;
  }

  const overlay = (
    <div className="fixed inset-0 z-[100002] pointer-events-auto">
      <svg aria-hidden="true" className="absolute inset-0 h-full w-full">
        <defs>
          <mask id={`onboarding-tour-mask-${runId}-${stepIndex}`}>
            <rect fill="white" height="100%" width="100%" x="0" y="0" />
            {targetBox ? (
              <rect
                fill="black"
                height={targetBox.height}
                rx="22"
                ry="22"
                width={targetBox.width}
                x={targetBox.left}
                y={targetBox.top}
              />
            ) : null}
          </mask>
        </defs>
        <rect fill="rgba(15, 23, 42, 0.72)" height="100%" mask={`url(#onboarding-tour-mask-${runId}-${stepIndex})`} width="100%" x="0" y="0" />
      </svg>

      {targetBox ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute rounded-[1.35rem] border-2 border-primary bg-transparent shadow-[0_0_0_6px_rgba(139,92,246,0.20),0_18px_45px_rgba(15,23,42,0.22)] transition-all duration-200"
          style={{
            height: targetBox.height,
            left: targetBox.left,
            top: targetBox.top,
            width: targetBox.width,
          }}
        />
      ) : null}

      <section
        aria-live="polite"
        className={`absolute rounded-[1.35rem] border border-border/80 bg-card text-card-foreground shadow-[0_26px_80px_rgba(2,6,23,0.34)] ${
          isMobile
            ? `left-3 max-h-[calc(50dvh-18px)] w-[calc(100vw-24px)] overflow-y-auto overscroll-contain p-4 ${mobileTooltipAtTop ? "top-3" : "bottom-3"}`
            : "w-[min(420px,calc(100vw-32px))] p-5"
        }`}
        data-tour-scroll-container="true"
        role="dialog"
        style={isMobile ? undefined : { left: tooltipPosition.left, top: tooltipPosition.top }}
      >
        {!isMobile && targetBox && tooltipPosition.placement !== "center" ? (
          <span
            className={`absolute left-1/2 h-4 w-4 -translate-x-1/2 rotate-45 border-border/80 bg-card ${
              tooltipPosition.placement === "bottom" ? "-top-2 border-l border-t" : "-bottom-2 border-b border-r"
            }`}
          />
        ) : null}

        <div className="relative flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-sm">
              <Sparkles size={18} />
            </div>
            <div>
              <p className="text-xs font-black uppercase tracking-[0.14em] text-muted-foreground">{t("onboarding.tutorialLabel")}</p>
              <h2 className="mt-1 text-xl font-black leading-tight text-foreground">{t(currentStep.titleKey)}</h2>
            </div>
          </div>
          <button
            aria-label={t("onboarding.close")}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-muted text-muted-foreground transition hover:bg-muted/80 hover:text-foreground"
            onClick={() => onClose(false)}
            type="button"
          >
            <X size={18} />
          </button>
        </div>

        <p className="mt-4 text-sm font-semibold leading-6 text-muted-foreground">{t(currentStep.messageKey)}</p>

        {shouldWaitForFirstTimeTarget && !targetBox ? (
          <p className="mt-4 rounded-xl border border-border/70 bg-muted/70 px-3 py-2 text-xs font-black uppercase tracking-[0.12em] text-muted-foreground">
            {t("onboarding.loadingTarget")}
          </p>
        ) : null}

        {currentStep.missionKey ? (
          <div className="mt-4 rounded-[1rem] border border-emerald-300/60 bg-emerald-100/70 p-4 text-emerald-900 dark:border-emerald-400/25 dark:bg-emerald-500/12 dark:text-emerald-100">
            <div className="flex items-center gap-3">
              <CheckCircle2 className="shrink-0" size={20} />
              <p className="font-black">{t(currentStep.missionKey)}</p>
            </div>
          </div>
        ) : null}

        <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex gap-1.5">
            {visibleSteps.map((step, index) => (
              <span
                aria-label={t("onboarding.stepLabel", { index: index + 1, title: t(step.titleKey) })}
                className={`h-2 rounded-full transition-all ${index === stepIndex ? "w-6 bg-primary" : "w-2 bg-muted"}`}
                key={step.id}
              />
            ))}
          </div>
          <div className="flex w-full gap-2 sm:w-auto">
            <button
              aria-label={t("onboarding.previous")}
              className="secondary-button h-11 w-full justify-center rounded-xl px-0 py-0 text-sm disabled:opacity-45 sm:w-11"
              disabled={stepIndex === 0}
              onClick={() => moveToStep(stepIndex - 1)}
              type="button"
            >
              <ArrowLeft size={16} />
            </button>
            {canMoveForward ? (
              <button
                aria-label={isLastStep ? t("onboarding.finish") : t("onboarding.next")}
                className="primary-button h-11 w-full justify-center rounded-xl px-0 py-0 text-sm sm:w-11"
                onClick={() => moveToStep(stepIndex + 1)}
                type="button"
              >
                {isLastStep ? <CheckCircle2 size={16} /> : <ArrowRight size={16} />}
              </button>
            ) : null}
          </div>
        </div>
      </section>
    </div>
  );

  return createPortal(overlay, document.body);
}
