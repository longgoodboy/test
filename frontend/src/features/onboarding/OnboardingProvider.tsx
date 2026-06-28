import { GraduationCap } from "lucide-react";
import { createContext, type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../auth/AuthContext";
import { GuidedTour } from "./GuidedTour";
import { HOME_ROUTE, getOnboardingSteps } from "./onboardingSteps";
import {
  hasSeenOnboarding,
  markOnboardingSeen,
  ONBOARDING_REPLAY_EVENT,
  resetOnboardingSeen,
} from "./onboardingStorage";

type OnboardingRunMode = "first-time" | "replay";
const PLACEMENT_PROMPT_STORAGE_KEY = "study-buddy:placement-prompt-pending";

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
  const { mode, user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [isTourOpen, setIsTourOpen] = useState(false);
  const [runId, setRunId] = useState(0);
  const [runMode, setRunMode] = useState<OnboardingRunMode>("first-time");
  const [pendingOpenMode, setPendingOpenMode] = useState<OnboardingRunMode | null>(null);
  const [showPlacementPrompt, setShowPlacementPrompt] = useState(false);
  const [hasDismissedAutoOpen, setHasDismissedAutoOpen] = useState(false);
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
      if (nextMode === "replay") {
        setHasDismissedAutoOpen(true);
      }
      setIsTourOpen(false);
      setRunMode(nextMode);
      setPendingOpenMode(nextMode);
      navigate(HOME_ROUTE, { replace: true });
    },
    [clearAutoOpenTimer, clearOpenTimer, clearPlacementPromptFlag, navigate],
  );

  const startOnboarding = useCallback(() => {
    openFromHome("first-time");
  }, [openFromHome]);

  const startReplayOnboarding = useCallback(() => {
    openFromHome("replay");
  }, [openFromHome]);

  const closeOnboarding = useCallback(() => {
    clearAutoOpenTimer();
    clearOpenTimer();
    if (runMode === "first-time") {
      setHasDismissedAutoOpen(true);
    }
    setPendingOpenMode(null);
    setIsTourOpen(false);
  }, [clearAutoOpenTimer, clearOpenTimer, runMode]);

  const completeOnboarding = useCallback(() => {
    clearAutoOpenTimer();
    clearOpenTimer();
    markOnboardingSeen(getOnboardingKey());
    setHasDismissedAutoOpen(false);
    setPendingOpenMode(null);
    setIsTourOpen(false);
    const shouldShowPlacementPrompt = mode === "authenticated";
    if (shouldShowPlacementPrompt && typeof window !== "undefined") {
      window.sessionStorage.setItem(PLACEMENT_PROMPT_STORAGE_KEY, "true");
      navigate(HOME_ROUTE, { replace: true });
    }
    setShowPlacementPrompt(shouldShowPlacementPrompt);
  }, [clearAutoOpenTimer, clearOpenTimer, getOnboardingKey, mode, navigate]);

  const resetOnboarding = useCallback(() => {
    clearAutoOpenTimer();
    clearOpenTimer();
    setHasDismissedAutoOpen(false);
    resetOnboardingSeen(getOnboardingKey());
    startOnboarding();
  }, [clearAutoOpenTimer, clearOpenTimer, getOnboardingKey, startOnboarding]);

  useEffect(() => {
    clearAutoOpenTimer();

    if ((mode !== "authenticated" && mode !== "guest") || isTourOpen) {
      return undefined;
    }

    if (location.pathname !== HOME_ROUTE) {
      return undefined;
    }

    if (hasDismissedAutoOpen || hasSeenOnboarding(getOnboardingKey())) {
      return undefined;
    }

    autoOpenTimerRef.current = window.setTimeout(startOnboarding, 700);
    return clearAutoOpenTimer;
  }, [clearAutoOpenTimer, getOnboardingKey, hasDismissedAutoOpen, isTourOpen, location.pathname, mode, startOnboarding]);

  useEffect(() => {
    if (pendingOpenMode === null || isTourOpen) {
      return undefined;
    }

    if ((mode !== "authenticated" && mode !== "guest") || location.pathname !== HOME_ROUTE) {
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
  }, [clearOpenTimer, isTourOpen, location.pathname, mode, pendingOpenMode]);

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
      {showPlacementPrompt && (
        <div className="fixed inset-0 z-[100003] flex items-center justify-center bg-black/55 p-4 animate-in fade-in duration-300">
          <div className="w-full max-w-sm rounded-3xl border border-border/80 bg-background p-6 text-card-foreground shadow-[0_24px_80px_rgba(15,23,42,0.28)] animate-in zoom-in-95 duration-300">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
              <GraduationCap size={22} />
            </div>
            <h2 className="mb-2 text-xl font-bold leading-tight text-foreground">{"Ki\u1ec3m tra \u0111\u1ea7u v\u00e0o"}</h2>
            <p className="mb-6 text-sm leading-6 text-muted-foreground">
              {"H\u00e3y l\u00e0m m\u1ed9t b\u00e0i ki\u1ec3m tra ng\u1eafn \u0111\u1ec3 h\u1ec7 th\u1ed1ng \u0111\u00e1nh gi\u00e1 tr\u00ecnh \u0111\u1ed9 v\u00e0 g\u1ee3i \u00fd l\u1ed9 tr\u00ecnh h\u1ecdc ph\u00f9 h\u1ee3p nh\u1ea5t v\u1edbi b\u1ea1n."}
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
                {"B\u1eaft \u0111\u1ea7u ki\u1ec3m tra"}
              </button>
              <button
                onClick={() => {
                  clearPlacementPromptFlag();
                  setShowPlacementPrompt(false);
                }}
                className="secondary-button w-full justify-center"
              >
                {"\u0110\u1ec3 sau"}
              </button>
            </div>
          </div>
        </div>
      )}
    </OnboardingContext.Provider>
  );
}
