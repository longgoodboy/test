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

  const getOnboardingKey = useCallback(() => {
    if (mode === "guest") {
      return "guest";
    }
    return user?.id;
  }, [mode, user?.id]);

  const openFromHome = useCallback(
    (mode: OnboardingRunMode) => {
      clearAutoOpenTimer();
      clearOpenTimer();
      if (mode === "first-time") {
        markOnboardingSeen(getOnboardingKey());
      }
      setIsTourOpen(false);
      setRunMode(mode);
      setPendingOpenMode(mode);
      navigate(HOME_ROUTE, { replace: true });
    },
    [clearAutoOpenTimer, clearOpenTimer, getOnboardingKey, navigate],
  );

  const startOnboarding = useCallback(() => {
    openFromHome("first-time");
  }, [openFromHome]);

  const startReplayOnboarding = useCallback(() => {
    openFromHome("replay");
  }, [openFromHome]);

  const [showPlacementPrompt, setShowPlacementPrompt] = useState(false);

  const closeOnboarding = useCallback(() => {
    clearAutoOpenTimer();
    clearOpenTimer();
    setPendingOpenMode(null);
    setIsTourOpen(false);
  }, [clearAutoOpenTimer, clearOpenTimer]);

  const completeOnboarding = useCallback(() => {
    clearAutoOpenTimer();
    clearOpenTimer();
    setPendingOpenMode(null);
    setIsTourOpen(false);
    if (mode === "authenticated") {
      setShowPlacementPrompt(true);
    }
  }, [clearAutoOpenTimer, clearOpenTimer, mode]);

  const resetOnboarding = useCallback(() => {
    clearAutoOpenTimer();
    clearOpenTimer();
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

    if (hasSeenOnboarding(getOnboardingKey())) {
      return undefined;
    }

    autoOpenTimerRef.current = window.setTimeout(startOnboarding, 700);
    return clearAutoOpenTimer;
  }, [clearAutoOpenTimer, getOnboardingKey, isTourOpen, location.pathname, mode, startOnboarding]);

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
        <div className="fixed inset-0 z-[100003] flex items-center justify-center bg-black/50 p-4 animate-in fade-in duration-300">
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-xl animate-in zoom-in-95 duration-300">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
              <span className="text-2xl">🎓</span>
            </div>
            <h2 className="mb-2 text-xl font-bold text-slate-900">Kiểm tra đầu vào</h2>
            <p className="mb-6 text-sm text-slate-600">
              Hãy làm một bài kiểm tra ngắn để hệ thống đánh giá trình độ và đưa ra lộ trình học tập phù hợp nhất với bạn nhé!
            </p>
            <div className="flex flex-col gap-3">
              <button
                onClick={() => {
                  setShowPlacementPrompt(false);
                  navigate("/placement-test");
                }}
                className="primary-button w-full justify-center"
              >
                Bắt đầu kiểm tra
              </button>
              <button
                onClick={() => setShowPlacementPrompt(false)}
                className="secondary-button w-full justify-center"
              >
                Để sau
              </button>
            </div>
          </div>
        </div>
      )}
    </OnboardingContext.Provider>
  );
}
