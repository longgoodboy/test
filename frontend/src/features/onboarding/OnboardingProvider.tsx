import { GraduationCap } from "lucide-react";
import { createContext, type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../auth/AuthContext";
import { GuidedTour } from "./GuidedTour";
import { HOME_ROUTE, getOnboardingSteps } from "./onboardingSteps";
import {
  hasSeenOnboarding,
  markOnboardingDismissed,
  markOnboardingSeen,
  ONBOARDING_REPLAY_EVENT,
  resetOnboardingSeen,
} from "./onboardingStorage";

type OnboardingRunMode = "first-time" | "replay";
const PLACEMENT_PROMPT_STORAGE_KEY = "study-buddy:placement-prompt-pending";
const GUEST_ONBOARDING_ENABLED = false;

export type OnboardingContextValue = {
  closeOnboarding: () => void;
  completeOnboarding: () => void;
  isOnboardingOpen: boolean;
  resetOnboarding: () => void;
  startOnboarding: () => void;
  startReplayOnboarding: () => void;
};

export const OnboardingContext = createContext<OnboardingContextValue | null>(null);

export function OnboardingProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const { mode, user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [isTourOpen, setIsTourOpen] = useState(false);
  const [runId, setRunId] = useState(0);
  const [runMode, setRunMode] = useState<OnboardingRunMode>("first-time");
  const [pendingOpenMode, setPendingOpenMode] = useState<OnboardingRunMode | null>(null);
  const [showPlacementPrompt, setShowPlacementPrompt] = useState(false);
  const isOnboardingEnabled = mode === "authenticated" || (mode === "guest" && GUEST_ONBOARDING_ENABLED);
  const onboardingSteps = useMemo(() => getOnboardingSteps(mode === "guest" ? "guest" : "authenticated"), [mode]);
  const autoOpenTimerRef = useRef<number | null>(null);
  const openTimerRef = useRef<number | null>(null);

  const clearAutoOpenTimer = useCallback(() => {
    if (autoOpenTimerRef.current === null) return;
    window.clearTimeout(autoOpenTimerRef.current);
    autoOpenTimerRef.current = null;
  }, []);

  const clearOpenTimer = useCallback(() => {
    if (openTimerRef.current === null) return;
    window.clearTimeout(openTimerRef.current);
    openTimerRef.current = null;
  }, []);

  const clearPlacementPromptFlag = useCallback(() => {
    if (typeof window === "undefined") return;
    window.sessionStorage.removeItem(PLACEMENT_PROMPT_STORAGE_KEY);
  }, []);

  const queuePlacementPromptForCheck = useCallback(() => {
    if (mode !== "authenticated" || typeof window === "undefined") return;
    window.sessionStorage.setItem(PLACEMENT_PROMPT_STORAGE_KEY, "true");
    setShowPlacementPrompt(true);
    navigate(HOME_ROUTE, { replace: true });
  }, [mode, navigate]);

  const getOnboardingKey = useCallback(() => {
    if (mode === "guest") {
      return "guest";
    }
    return user?.id;
  }, [mode, user?.id]);

  const openFromHome = useCallback(
    (nextMode: OnboardingRunMode) => {
      clearAutoOpenTimer();
      clearOpenTimer();
      setShowPlacementPrompt(false);
      clearPlacementPromptFlag();
      setIsTourOpen(false);
      setRunMode(nextMode);
      setPendingOpenMode(nextMode);
      navigate(HOME_ROUTE, { replace: true });
    },
    [clearAutoOpenTimer, clearOpenTimer, clearPlacementPromptFlag, navigate],
  );

  const startOnboarding = useCallback(() => {
    if (!isOnboardingEnabled) return;
    openFromHome("first-time");
  }, [isOnboardingEnabled, openFromHome]);

  const startReplayOnboarding = useCallback(() => {
    if (!isOnboardingEnabled) return;
    openFromHome("replay");
  }, [isOnboardingEnabled, openFromHome]);

  const closeOnboarding = useCallback(() => {
    clearAutoOpenTimer();
    clearOpenTimer();
    if (runMode === "first-time") {
      markOnboardingDismissed(getOnboardingKey());
    }
    setPendingOpenMode(null);
    setIsTourOpen(false);
    queuePlacementPromptForCheck();
  }, [clearAutoOpenTimer, clearOpenTimer, getOnboardingKey, queuePlacementPromptForCheck, runMode]);

  const completeOnboarding = useCallback(() => {
    clearAutoOpenTimer();
    clearOpenTimer();
    markOnboardingSeen(getOnboardingKey());
    setPendingOpenMode(null);
    setIsTourOpen(false);
    queuePlacementPromptForCheck();
  }, [clearAutoOpenTimer, clearOpenTimer, getOnboardingKey, queuePlacementPromptForCheck]);

  const resetOnboarding = useCallback(() => {
    clearAutoOpenTimer();
    clearOpenTimer();
    resetOnboardingSeen(getOnboardingKey());
    startOnboarding();
  }, [clearAutoOpenTimer, clearOpenTimer, getOnboardingKey, startOnboarding]);

  useEffect(() => {
    clearAutoOpenTimer();

    if (!isOnboardingEnabled || isTourOpen) {
      return undefined;
    }

    if (location.pathname !== HOME_ROUTE) {
      return undefined;
    }

    if (pendingOpenMode !== null || hasSeenOnboarding(getOnboardingKey())) {
      return undefined;
    }

    autoOpenTimerRef.current = window.setTimeout(startOnboarding, 700);
    return clearAutoOpenTimer;
  }, [clearAutoOpenTimer, getOnboardingKey, isOnboardingEnabled, isTourOpen, location.pathname, mode, pendingOpenMode, startOnboarding]);

  useEffect(() => {
    if (pendingOpenMode === null || isTourOpen) {
      return undefined;
    }

    if (!isOnboardingEnabled || location.pathname !== HOME_ROUTE) {
      return undefined;
    }

    clearOpenTimer();
    openTimerRef.current = window.setTimeout(() => {
      openTimerRef.current = null;
      setRunId((current) => current + 1);
      setIsTourOpen(true);
      setPendingOpenMode(null);
    }, 120);

    return clearOpenTimer;
  }, [clearOpenTimer, isOnboardingEnabled, isTourOpen, location.pathname, mode, pendingOpenMode]);

  useEffect(() => {
    return () => {
      clearAutoOpenTimer();
      clearOpenTimer();
    };
  }, [clearAutoOpenTimer, clearOpenTimer]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.sessionStorage.getItem(PLACEMENT_PROMPT_STORAGE_KEY) === "true") {
      setShowPlacementPrompt(true);
    }
  }, []);

  useEffect(() => {
    const handleReplay = () => startReplayOnboarding();
    window.addEventListener(ONBOARDING_REPLAY_EVENT, handleReplay);
    return () => window.removeEventListener(ONBOARDING_REPLAY_EVENT, handleReplay);
  }, [startReplayOnboarding]);

  const value = useMemo<OnboardingContextValue>(
    () => ({
      closeOnboarding,
      completeOnboarding,
      isOnboardingOpen: isTourOpen,
      resetOnboarding,
      startOnboarding,
      startReplayOnboarding,
    }),
    [closeOnboarding, completeOnboarding, isTourOpen, resetOnboarding, startOnboarding, startReplayOnboarding],
  );

  return (
    <OnboardingContext.Provider value={value}>
      {children}
      {isOnboardingEnabled ? (
        <GuidedTour
          isOpen={isTourOpen}
          steps={onboardingSteps}
          onClose={(completed) => {
            if (completed) {
              completeOnboarding();
              return;
            }
            closeOnboarding();
          }}
          runId={runId}
          runMode={runMode}
        />
      ) : null}
      {showPlacementPrompt && (
        <div className="fixed inset-0 z-[100003] flex items-center justify-center bg-black/55 p-4 animate-in fade-in duration-300">
          <div className="w-full max-w-sm rounded-3xl border border-border/80 bg-background p-6 text-card-foreground shadow-[0_24px_80px_rgba(15,23,42,0.28)] animate-in zoom-in-95 duration-300">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
              <GraduationCap size={22} />
            </div>
            <h2 className="mb-2 text-xl font-bold leading-tight text-foreground">{t("onboarding.placementPrompt.title")}</h2>
            <p className="mb-6 text-sm leading-6 text-muted-foreground">
              {t("onboarding.placementPrompt.description")}
            </p>
            <div className="flex flex-col gap-3">
              <button
                onClick={() => {
                  clearPlacementPromptFlag();
                  setShowPlacementPrompt(false);
                  navigate("/placement-test");
                }}
                className="primary-button w-full justify-center"
              >
                {t("onboarding.placementPrompt.start")}
              </button>
              <button
                onClick={() => {
                  clearPlacementPromptFlag();
                  setShowPlacementPrompt(false);
                }}
                className="secondary-button w-full justify-center"
              >
                {t("onboarding.placementPrompt.later")}
              </button>
            </div>
          </div>
        </div>
      )}
    </OnboardingContext.Provider>
  );
}
