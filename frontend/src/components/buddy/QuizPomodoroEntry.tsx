import { Coffee, PlayCircle, Sparkles } from "lucide-react";
import { useTranslation } from "react-i18next";
import { formatPomodoroTime } from "./usePomodoroSession";

type QuizPomodoroEntryProps = {
  breakDurationSeconds?: number;
  currentQuestionIndex: number;
  onStartBreak: () => void;
};

export function QuizPomodoroEntry({
  breakDurationSeconds = 5 * 60,
  currentQuestionIndex,
  onStartBreak,
}: QuizPomodoroEntryProps) {
  const { t } = useTranslation();

  return (
    <section className="rounded-[1.6rem] border border-border/80 bg-card/92 p-4 shadow-soft sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="inline-flex items-center gap-2 rounded-full bg-amber-100 px-3 py-1 text-[11px] font-black uppercase tracking-[0.14em] text-amber-900">
            <Coffee size={13} /> {t("buddy.pomodoro.badge")}
          </p>
          <h3 className="mt-3 text-xl font-black text-foreground">{t("buddy.pomodoro.title")}</h3>
          <p className="mt-2 text-sm font-semibold leading-6 text-muted-foreground">{t("buddy.pomodoro.description")}</p>
        </div>
        <div className="w-fit rounded-2xl border border-amber-200 bg-amber-50 px-3 py-2 text-left text-xs font-black uppercase tracking-[0.12em] text-amber-900 sm:text-right">
          <p>{formatPomodoroTime(breakDurationSeconds)}</p>
          <p className="mt-1 text-[10px]">{t("buddy.pomodoro.question", { index: currentQuestionIndex + 1 })}</p>
        </div>
      </div>

      <div className="mt-4 rounded-[1.2rem] border border-dashed border-primary/35 bg-primary/5 p-4">
        <div className="flex items-start gap-3">
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-primary text-primary-foreground">
            <Sparkles size={17} />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-black text-foreground">{t("buddy.pomodoro.breakOnlyTitle")}</p>
            <p className="mt-1 text-sm font-semibold leading-6 text-muted-foreground">{t("buddy.pomodoro.breakOnlyDescription")}</p>
          </div>
        </div>
      </div>

      <button className="primary-button mt-4 w-full justify-center" data-onboarding="pomodoro-entry" onClick={onStartBreak} type="button">
        <PlayCircle size={18} />
        {t("buddy.pomodoro.start")}
      </button>
      <p className="mt-3 text-center text-xs font-bold leading-5 text-muted-foreground">{t("buddy.pomodoro.storeHint")}</p>
    </section>
  );
}
