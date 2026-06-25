import { Coffee, PlayCircle, Sparkles } from "lucide-react";
import { useTranslation } from "react-i18next";
import { formatPomodoroTime } from "./usePomodoroSession";

const BREAK_DURATION_OPTIONS = [2, 3, 5, 10, 15, 20, 25] as const;

type QuizPomodoroEntryProps = {
  breakDurationSeconds?: number;
  currentQuestionIndex: number;
  hasUsedBreak?: boolean;
  onBreakDurationChange?: (seconds: number) => void;
  onStartBreak: () => void;
};

export function QuizPomodoroEntry({
  breakDurationSeconds = 5 * 60,
  currentQuestionIndex,
  hasUsedBreak = false,
  onBreakDurationChange,
  onStartBreak,
}: QuizPomodoroEntryProps) {
  const { t } = useTranslation();
  const breakMinutes = Math.round(breakDurationSeconds / 60);
  const selectedBreakMinutes = BREAK_DURATION_OPTIONS.includes(breakMinutes as (typeof BREAK_DURATION_OPTIONS)[number])
    ? breakMinutes
    : 5;

  return (
    <section className="overflow-hidden rounded-[1.4rem] border border-border/80 bg-card/94 p-4 shadow-soft sm:p-5">
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-3">
          <div className="min-w-0 flex-1">
            <p className="inline-flex items-center gap-2 rounded-full bg-amber-100/90 px-3 py-1 text-[11px] font-black uppercase tracking-[0.14em] text-amber-900 shadow-sm">
              <Coffee size={13} /> {t("buddy.pomodoro.badge")}
            </p>
            <h3 className="mt-3 text-lg font-black leading-tight text-foreground sm:text-[1.25rem]">{t("buddy.pomodoro.title")}</h3>
            <p className="mt-1 max-w-md text-sm font-semibold leading-6 text-muted-foreground">{t("buddy.pomodoro.description")}</p>
          </div>

          <div className="rounded-[1.15rem] border border-amber-200/80 bg-amber-50/90 px-4 py-3 text-amber-950 shadow-sm">
            <div className="flex items-end justify-between gap-3">
              <p className="min-w-0 text-[11px] font-black uppercase tracking-[0.12em] text-amber-800/80">{t("buddy.pomodoro.question", { index: currentQuestionIndex + 1 })}</p>
              <p className="shrink-0 text-2xl font-black tabular-nums leading-none sm:text-[1.75rem]">{formatPomodoroTime(breakDurationSeconds)}</p>
            </div>
          </div>
        </div>

        <div className="grid gap-3">
          <div className="rounded-[1.15rem] border border-primary/14 bg-gradient-to-br from-primary/[0.07] via-primary/[0.045] to-transparent p-3.5">
            <div className="flex items-start gap-3">
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-sm">
                <Sparkles size={17} />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-black leading-6 text-foreground">{t("buddy.pomodoro.breakOnlyTitle")}</p>
              </div>
            </div>
          </div>

          <label className="flex min-w-0 flex-col rounded-[1.15rem] border border-border/75 bg-muted/35 p-3.5">
            <span className="text-[11px] font-black uppercase tracking-[0.12em] text-muted-foreground">{t("buddy.pomodoro.durationLabel")}</span>
            <select
              className="mt-2 h-11 w-full rounded-xl border border-border/80 bg-card px-3 text-sm font-bold text-foreground shadow-sm outline-none transition focus:border-primary/40 focus:ring-2 focus:ring-primary/15"
              onChange={(event) => onBreakDurationChange?.(Number(event.target.value) * 60)}
              value={selectedBreakMinutes}
            >
              {BREAK_DURATION_OPTIONS.map((minutes) => (
                <option key={minutes} value={minutes}>
                  {minutes} {t("buddy.pomodoro.minutes")}
                </option>
              ))}
            </select>
            <p className="mt-2 text-xs font-semibold text-muted-foreground">{formatPomodoroTime(breakDurationSeconds)}</p>
          </label>
        </div>

        <button
          className="primary-button h-12 w-full justify-center rounded-[1rem] text-sm font-black shadow-[0_16px_36px_rgba(109,76,255,0.18)] disabled:cursor-not-allowed disabled:opacity-55"
          data-onboarding="pomodoro-entry"
          disabled={hasUsedBreak}
          onClick={onStartBreak}
          type="button"
        >
          <PlayCircle size={18} />
          {hasUsedBreak ? t("buddy.pomodoro.used") : t("buddy.pomodoro.start")}
        </button>
      </div>
    </section>
  );
}
