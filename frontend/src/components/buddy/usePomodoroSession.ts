import { useEffect, useState } from "react";

export type PomodoroSessionMode = "idle" | "focus" | "paused" | "break" | "complete";

type UsePomodoroSessionArgs = {
  breakDurationSeconds: number;
  initialMode?: PomodoroSessionMode;
  initialSecondsLeft?: number;
  onBreakComplete?: () => void;
};

export function formatPomodoroTime(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
}

export function usePomodoroSession({ breakDurationSeconds, initialMode = "idle", initialSecondsLeft, onBreakComplete }: UsePomodoroSessionArgs) {
  const [mode, setMode] = useState<PomodoroSessionMode>(initialMode);
  const [secondsLeft, setSecondsLeft] = useState(initialSecondsLeft ?? breakDurationSeconds);

  useEffect(() => {
    setMode(initialMode);
    setSecondsLeft(initialSecondsLeft ?? breakDurationSeconds);
  }, [breakDurationSeconds, initialMode, initialSecondsLeft]);

  useEffect(() => {
    if (mode !== "break") return undefined;
    if (secondsLeft <= 0) {
      setMode("complete");
      onBreakComplete?.();
      return undefined;
    }

    const timeoutId = window.setTimeout(() => {
      setSecondsLeft((current) => Math.max(0, current - 1));
    }, 1000);

    return () => window.clearTimeout(timeoutId);
  }, [mode, onBreakComplete, secondsLeft]);

  return {
    mode,
    secondsLeft,
    startBreak: () => {
      setMode("break");
      setSecondsLeft(breakDurationSeconds);
    },
    pauseBreak: () => {
      if (mode === "break") setMode("paused");
    },
    reset: () => {
      setMode("idle");
      setSecondsLeft(breakDurationSeconds);
    },
    resumeBreak: () => {
      if (mode === "paused") setMode("break");
    },
    setMode,
  };
}
