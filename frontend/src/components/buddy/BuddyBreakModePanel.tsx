import { Coffee, Pause, Play, RotateCcw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { formatPomodoroTime, usePomodoroSession } from "./usePomodoroSession";

type BuddyBreakModePanelProps = {
  breakDurationSeconds?: number;
  initialSecondsLeft?: number;
  isPaused?: boolean;
  onBreakComplete: () => void;
  onPauseBreak?: (secondsLeft: number) => void;
  onResetBreak?: (secondsLeft: number) => void;
  onReturnNow: () => void;
  onResumeBreak?: (secondsLeft: number) => void;
};

export function BuddyBreakModePanel({
  breakDurationSeconds = 5 * 60,
  initialSecondsLeft,
  isPaused = false,
  onBreakComplete,
  onPauseBreak,
  onResetBreak,
  onReturnNow,
  onResumeBreak,
}: BuddyBreakModePanelProps) {
  const { t } = useTranslation();
  const session = usePomodoroSession({
    breakDurationSeconds,
    initialMode: initialSecondsLeft === 0 ? "complete" : isPaused ? "paused" : "break",
    initialSecondsLeft: initialSecondsLeft ?? breakDurationSeconds,
    onBreakComplete,
  });

  return (
    <section className="rounded-[1.5rem] border border-border/80 bg-card/88 p-4 text-card-foreground shadow-soft backdrop-blur sm:p-5">
      <div className="flex flex-col gap-4">
        <div className="min-w-0">
          <p className="inline-flex items-center gap-2 rounded-full border border-amber-400/25 bg-amber-500/10 px-3 py-1 text-[11px] font-black uppercase tracking-[0.14em] text-amber-700 dark:border-amber-300/18 dark:bg-amber-400/12 dark:text-amber-200">
            <Coffee size={13} /> {t("buddy.breakMode.badge")}
          </p>
          <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <h2 className="text-3xl font-black tabular-nums leading-none text-foreground">{formatPomodoroTime(session.secondsLeft)}</h2>
              <p className="mt-3 max-w-[28rem] text-sm font-semibold leading-6 text-muted-foreground">{t("buddy.breakMode.description")}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        {session.mode === "break" ? (
          <button className="secondary-button h-12 justify-center rounded-[1rem]" onClick={() => {
            session.pauseBreak();
            onPauseBreak?.(session.secondsLeft);
          }} type="button">
            <Pause size={16} />
            {t("buddy.breakMode.pause")}
          </button>
        ) : session.mode === "paused" ? (
          <button className="primary-button h-12 justify-center rounded-[1rem]" onClick={() => {
            session.resumeBreak();
            onResumeBreak?.(session.secondsLeft);
          }} type="button">
            <Play size={16} />
            {t("buddy.breakMode.resume")}
          </button>
        ) : null}

        <button className="secondary-button h-12 justify-center rounded-[1rem]" onClick={() => {
          session.reset();
          onResetBreak?.(breakDurationSeconds);
        }} type="button">
          <RotateCcw size={16} />
          {t("buddy.breakMode.reset")}
        </button>

        <button className="primary-button h-12 justify-center rounded-[1rem]" onClick={onReturnNow} type="button">
          {t("buddy.breakMode.returnToQuiz")}
        </button>
      </div>

      <div className="mt-4 rounded-[1rem] border border-amber-400/15 bg-amber-500/8 px-3.5 py-3">
        <p className="text-sm font-semibold leading-6 text-amber-700/90 dark:text-amber-200/85">{t("buddy.breakMode.footer")}</p>
      </div>
    </section>
  );
}
