import { ArrowRight, BookOpenCheck, Brain, CheckCircle2, Loader2, Newspaper, Sparkles } from "lucide-react";
import type { ApiNewsfeedItem } from "../../services/newsfeedApi";
import type { BreakQuest } from "../../services/types";
import { useTranslation } from "react-i18next";

type BreakFlowStage = "idle" | "news" | "vocab" | "quiz" | "result";

type BreakQuestResult = {
  correctCount: number;
  totalQuestions: number;
};

type BreakQuestJourneyPanelProps = {
  activeArticle: ApiNewsfeedItem | null;
  activeStage: BreakFlowStage;
  errorMessage: string;
  isLoading: boolean;
  onOpenNewsQuest: () => void;
  onRestart: () => void;
  onRevealQuiz: () => void;
  onRevealVocab: () => void;
  onSelectAnswer: (questionId: string, optionIndex: number) => void;
  onSubmitQuiz: () => void;
  quest: BreakQuest | null;
  quizResult: BreakQuestResult | null;
  selectedAnswers: Record<string, number>;
};

function renderSourceLabel(source: string | undefined, t: any) {
  if (!source) return t("breakQuest.source_fast");
  return source === "llm" ? t("breakQuest.source_llm") : source === "fallback" ? t("breakQuest.source_fallback") : source;
}

export function BreakQuestJourneyPanel({
  activeArticle,
  activeStage,
  errorMessage,
  isLoading,
  onOpenNewsQuest,
  onRestart,
  onRevealQuiz,
  onRevealVocab,
  onSelectAnswer,
  onSubmitQuiz,
  quest,
  quizResult,
  selectedAnswers,
}: BreakQuestJourneyPanelProps) {
  const { t } = useTranslation();
  const allAnswered = Boolean(
    quest?.questions?.length && quest.questions.every((question) => selectedAnswers[question.id] !== undefined),
  );

  return (
    <section>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-black uppercase tracking-[0.14em] text-violet-700">Break Quest</p>
          <h2 className="mt-1 text-lg font-extrabold text-slate-950">{t("breakQuest.title")}</h2>
          {activeStage === "idle" ? (
            <p className="mt-2 text-sm font-semibold leading-6 text-slate-800">
              {t("breakQuest.description")}
            </p>
          ) : null}
        </div>

        <div className="rounded-2xl bg-primary/10 p-3 text-primary">
          <Sparkles size={18} />
        </div>
      </div>

      {/* Removed redundant step indicators and idle state banner */}

      {isLoading ? (
        <div className="mt-5 rounded-[1.35rem] border border-sky-200 bg-sky-50 p-4 text-sky-950">
          <div className="flex items-center gap-2 text-sm font-black">
            <Loader2 className="animate-spin" size={16} />
            {t("breakQuest.loading_title")}
          </div>
          <p className="mt-2 text-sm font-semibold leading-6 text-sky-900/80">
            {t("breakQuest.loading_desc")}
          </p>
        </div>
      ) : null}

      {errorMessage ? (
        <div className="mt-5 rounded-[1.35rem] border border-rose-200 bg-rose-50 p-4 text-rose-900">
          <p className="text-sm font-black">{t("breakQuest.error_title")}</p>
          <p className="mt-2 text-sm font-semibold leading-6">{errorMessage}</p>
          <button className="secondary-button mt-4" onClick={onOpenNewsQuest} type="button">
            {t("breakQuest.btn_retry")}
          </button>
        </div>
      ) : null}

      {quest && (activeStage === "news" || activeStage === "vocab" || activeStage === "quiz" || activeStage === "result") ? (
        <div className="mt-5 space-y-4">
          {(activeStage === "news" || activeStage === "vocab" || activeStage === "quiz" || activeStage === "result") && activeArticle ? (
            <article className="overflow-hidden rounded-[1.45rem] border border-amber-200/90 bg-[linear-gradient(180deg,rgba(255,251,235,0.98),rgba(255,255,255,0.96))] shadow-[0_18px_36px_rgba(148,163,184,0.12)]">
              {activeArticle.imageUrl ? (
                <div className="relative overflow-hidden">
                  <img
                    alt={activeArticle.imageAlt ?? activeArticle.title}
                    className="h-48 w-full object-cover"
                    src={activeArticle.imageUrl}
                  />
                  <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(255,255,255,0.02),rgba(15,23,42,0.08))]" />
                </div>
              ) : (
                <div className="grid h-44 place-items-center bg-gradient-to-br from-primary/15 via-accent/10 to-secondary/10 text-primary">
                  <Newspaper size={28} />
                </div>
              )}

              <div className="space-y-4 p-5">
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-black uppercase tracking-[0.12em] text-slate-700">
                  <span className="rounded-full border border-violet-200 bg-violet-100/80 px-2.5 py-1 text-violet-700">{activeArticle.source}</span>
                  <span className="text-slate-600">{activeArticle.publishedAt}</span>
                  <span className="rounded-full border border-slate-200 bg-white/72 px-2.5 py-1 text-slate-700">{renderSourceLabel(quest.source, t)}</span>
                </div>
                <h3 className="line-clamp-2 text-xl font-extrabold leading-8 text-slate-950">{quest.title}</h3>
                
                {quest.englishPassage && (
                  <div className="rounded-xl border border-slate-200/90 bg-white/82 p-4 text-[15px] leading-relaxed text-slate-900 shadow-sm">
                    {quest.englishPassage}
                  </div>
                )}

                <div className="mt-2 rounded-lg border border-primary/14 border-l-[3px] border-l-primary/45 bg-white/68 p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.7)]">
                  <p className="text-xs font-black uppercase tracking-wider text-violet-700">{t("breakQuest.summary_title")}</p>
                  <p className="mt-1 line-clamp-4 text-sm font-semibold leading-6 text-slate-800">{quest.summaryVi}</p>
                </div>

                {activeStage === "news" ? (
                  <button className="primary-button mt-2" onClick={onRevealVocab} type="button">
                    {t("breakQuest.btn_view_vocab")}
                    <ArrowRight size={16} />
                  </button>
                ) : null}
              </div>
            </article>
          ) : null}

          {(activeStage === "vocab" || activeStage === "quiz" || activeStage === "result") ? (
            <section className="rounded-[1.45rem] border border-border/70 bg-card/85 p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-black uppercase tracking-[0.14em] text-muted-foreground">{t("breakQuest.vocab_subtitle")}</p>
                  <h3 className="mt-1 text-base font-black text-foreground">{t("breakQuest.vocab_title")}</h3>
                </div>

                {activeStage === "vocab" ? (
                  <button className="primary-button" onClick={onRevealQuiz} type="button">
                    {t("breakQuest.btn_start_quiz")}
                    <Brain size={16} />
                  </button>
                ) : null}
              </div>

              <div className="mt-4 space-y-3">
                {quest.vocabulary.map((item, index) => (
                  <div className="rounded-[1.15rem] border border-border/70 bg-muted/25 p-4" key={`${item.word}-${index}`}>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-base font-black text-foreground">{item.word}</p>
                        <p className="mt-1 text-sm font-semibold text-primary">{item.meaningVi}</p>
                      </div>
                      <span className="rounded-full bg-muted px-2.5 py-1 text-[10px] font-black uppercase tracking-[0.12em] text-muted-foreground">
                        {t("breakQuest.vocab_word_index", { index: index + 1 })}
                      </span>
                    </div>
                    <p className="mt-3 text-sm font-semibold leading-6 text-muted-foreground">{item.exampleEn}</p>
                    {item.sourceSentence ? (
                      <p className="mt-2 text-xs font-semibold leading-5 text-muted-foreground/90">{t("breakQuest.vocab_source", { source: item.sourceSentence })}</p>
                    ) : null}
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          {(activeStage === "quiz" || activeStage === "result") ? (
            <section className="rounded-[1.45rem] border border-border/70 bg-card/85 p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-black uppercase tracking-[0.14em] text-muted-foreground">{t("breakQuest.quiz_subtitle")}</p>
                  <h3 className="mt-1 text-base font-black text-foreground">{t("breakQuest.quiz_title")}</h3>
                </div>
                <div className="rounded-2xl bg-amber-100 p-2 text-amber-700">
                  <Brain size={16} />
                </div>
              </div>

              <div className="mt-4 space-y-3">
                {quest.questions.map((question, index) => (
                  <div className="rounded-[1.15rem] border border-border/70 bg-muted/25 p-4" key={question.id}>
                    <p className="text-sm font-black leading-6 text-foreground">
                      {t("breakQuest.quiz_question", { index: index + 1 })}. {question.question}
                    </p>
                    <div className="mt-3 grid gap-2">
                      {question.options.map((option, optionIndex) => {
                        const isSelected = selectedAnswers[question.id] === optionIndex;
                        const isCorrect = activeStage === "result" && question.correctIndex === optionIndex;
                        const isWrong = activeStage === "result" && isSelected && question.correctIndex !== optionIndex;

                        return (
                          <button
                            className={`rounded-2xl border px-3 py-2 text-left text-sm font-semibold transition ${
                              isCorrect
                                ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                                : isWrong
                                  ? "border-rose-300 bg-rose-50 text-rose-900"
                                  : isSelected
                                    ? "border-primary bg-primary text-primary-foreground"
                                    : "border-border bg-card hover:border-primary/40 hover:bg-muted"
                            }`}
                            disabled={activeStage === "result"}
                            key={`${question.id}-${optionIndex}`}
                            onClick={() => onSelectAnswer(question.id, optionIndex)}
                            type="button"
                          >
                            {option}
                          </button>
                        );
                      })}
                    </div>

                    {activeStage === "result" ? (
                      <p className="mt-3 text-sm font-semibold leading-6 text-muted-foreground">{question.explanationVi}</p>
                    ) : null}
                  </div>
                ))}
              </div>

              {activeStage === "quiz" ? (
                <button
                  className="primary-button mt-4 w-full justify-center disabled:opacity-55"
                  disabled={!allAnswered}
                  onClick={onSubmitQuiz}
                  type="button"
                >
                  {t("breakQuest.btn_submit_quiz")}
                  <ArrowRight size={16} />
                </button>
              ) : null}
            </section>
          ) : null}

          {activeStage === "result" && quizResult ? (
            <div className="rounded-[1.35rem] border border-emerald-200 bg-emerald-50 p-4 text-emerald-950">
              <div className="flex items-center gap-2 text-sm font-black">
                <CheckCircle2 size={16} />
                {t("breakQuest.result_title")}
              </div>
              <p className="mt-2 text-sm font-semibold leading-6">
                {t("breakQuest.result_desc", { correct: quizResult.correctCount, total: quizResult.totalQuestions })}
              </p>
              <button className="secondary-button mt-4" onClick={onRestart} type="button">
                {t("breakQuest.btn_restart")}
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

export type { BreakFlowStage, BreakQuestResult };
