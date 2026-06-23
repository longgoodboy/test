import { Coffee, Pause, Play, RotateCcw } from "lucide-react";
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { formatPomodoroTime, usePomodoroSession } from "./usePomodoroSession";

type BuddyBreakModePanelProps = {
  breakDurationSeconds?: number;
  onBreakComplete: () => void;
  onReturnNow: () => void;
};

export function BuddyBreakModePanel({
  breakDurationSeconds = 5 * 60,
  onBreakComplete,
  onReturnNow,
}: BuddyBreakModePanelProps) {
  const { t } = useTranslation();
  const didStartRef = useRef(false);
  const session = usePomodoroSession({
    breakDurationSeconds,
    onBreakComplete,
  });

  useEffect(() => {
    if (didStartRef.current) return;
    didStartRef.current = true;
    session.startBreak();
  }, [session]);

  return (
    <section className="rounded-[1.6rem] border border-border/80 bg-card/86 p-4 text-card-foreground shadow-soft backdrop-blur sm:p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="inline-flex items-center gap-2 rounded-full border border-amber-400/25 bg-amber-500/10 px-3 py-1 text-[11px] font-black uppercase tracking-[0.14em] text-amber-700 dark:border-amber-300/18 dark:bg-amber-400/12 dark:text-amber-200">
            <Coffee size={13} /> {t("buddy.breakMode.badge")}
          </p>
          <h2 className="mt-3 text-2xl font-black text-foreground">{formatPomodoroTime(session.secondsLeft)}</h2>
          <p className="mt-2 max-w-2xl text-sm font-semibold leading-6 text-muted-foreground">{t("buddy.breakMode.description")}</p>
        </div>
        <div
          className={`w-fit rounded-2xl border px-3 py-2 text-xs font-black uppercase tracking-[0.12em] ${
            session.mode === "complete"
              ? "border-emerald-400/25 bg-emerald-500/12 text-emerald-700 dark:border-emerald-300/18 dark:bg-emerald-400/12 dark:text-emerald-200"
              : "border-amber-400/25 bg-amber-500/10 text-amber-700 dark:border-amber-300/18 dark:bg-amber-400/12 dark:text-amber-200"
          }`}
        >
          {session.mode === "complete" ? t("buddy.breakMode.complete") : t("buddy.breakMode.inProgress")}
        </div>
      </div>

      <div className="mt-4 grid gap-2 sm:flex sm:flex-wrap">
        {session.mode === "break" ? (
          <button className="secondary-button justify-center" onClick={session.pauseBreak} type="button">
            <Pause size={16} />
            {t("buddy.breakMode.pause")}
          </button>
        ) : session.mode === "paused" ? (
          <button className="primary-button justify-center" onClick={session.resumeBreak} type="button">
            <Play size={16} />
            {t("buddy.breakMode.resume")}
          </button>
        ) : null}

        <button className="secondary-button justify-center" onClick={session.reset} type="button">
          <RotateCcw size={16} />
          {t("buddy.breakMode.reset")}
        </button>

        <button className="primary-button justify-center" onClick={onReturnNow} type="button">
          {t("buddy.breakMode.returnToQuiz")}
        </button>
      </div>

      <p className="mt-4 text-sm font-semibold text-amber-700/90 dark:text-amber-200/85">{t("buddy.breakMode.footer")}</p>
    </section>
  );
}
