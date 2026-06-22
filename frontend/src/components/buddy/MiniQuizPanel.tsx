import { ArrowRight, Brain, CheckCircle2, RotateCcw } from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "../../auth/AuthContext";
import { QuizSpeechButton } from "../../features/quiz/QuizSpeechButton";
import { useQuizSpeech } from "../../features/quiz/useQuizSpeech";
import { useUserStats } from "../../features/user-stats/UserStatsProvider";
import { GuestAuthPromptModal } from "../GuestAuthPromptModal";
import { generateQuiz, isQuizSessionExpiredError, submitQuizAttempt } from "../../services/quizzesApi";
import type { Quiz, QuizAttempt } from "../../services/types";
import { emitUserStatsUpdated } from "../../services/userStatsEvents";

type MiniQuizPanelProps = {
  compact?: boolean;
  onCompleted: (attempt: QuizAttempt) => void;
};

type MiniQuizPhase = "idle" | "selecting" | "loading" | "ready" | "submitted";

export function MiniQuizPanel({ compact = false, onCompleted }: MiniQuizPanelProps) {
  const { t } = useTranslation();
  const { mode } = useAuth();
  const { applyStatsSnapshot } = useUserStats();
  const quizSpeech = useQuizSpeech();
  const [phase, setPhase] = useState<MiniQuizPhase>("idle");
  const [questionCount, setQuestionCount] = useState<1 | 2 | 3 | null>(null);
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, string>>({});
  const [attempt, setAttempt] = useState<QuizAttempt | null>(null);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isAuthPromptOpen, setIsAuthPromptOpen] = useState(false);

  const allAnswered = useMemo(() => {
    const questions = quiz?.questions ?? [];
    return questions.length > 0 && questions.every((question) => selectedAnswers[question.id]);
  }, [quiz, selectedAnswers]);

  function resetQuiz() {
    setPhase("idle");
    setQuestionCount(null);
    setQuiz(null);
    setSelectedAnswers({});
    setAttempt(null);
    setError("");
    setIsSubmitting(false);
  }

  function requireAuthenticatedSession() {
    if (mode === "authenticated") return true;
    setIsAuthPromptOpen(true);
    return false;
  }

  function startMiniQuiz() {
    if (!requireAuthenticatedSession()) return;
    setPhase("selecting");
  }

  async function fetchQuiz(nextCount: 1 | 2 | 3) {
    if (!requireAuthenticatedSession()) return;

    setPhase("loading");
    setQuestionCount(nextCount);
    setQuiz(null);
    setSelectedAnswers({});
    setAttempt(null);
    setError("");

    try {
      const data = await generateQuiz({
        cefrLevel: "A1",
        count: nextCount,
        difficulty: "beginner",
        mode: "mini_vocabulary",
        questionTypes: ["meaning", "reverse", "pronunciation"],
      });

      setQuiz({
        ...data,
        questions: (data.questions ?? []).slice(0, nextCount),
      });
      setPhase("ready");
    } catch {
      setError(t("buddy.miniQuiz.errors.loadFailed"));
      setPhase("selecting");
    }
  }

  async function handleSubmit() {
    if (!quiz || !allAnswered) return;
    if (!requireAuthenticatedSession()) return;

    setIsSubmitting(true);
    setError("");

    try {
      const nextAttempt = await submitQuizAttempt(
        quiz.quizId ?? quiz.id,
        Object.entries(selectedAnswers).map(([questionId, selectedOptionId]) => ({
          questionId,
          selectedOptionId,
        })),
        quiz.submissionToken,
      );

      if (nextAttempt.userStats) {
        applyStatsSnapshot(nextAttempt.userStats, { levelUp: nextAttempt.levelUp ?? null });
      }
      setAttempt(nextAttempt);
      setPhase("submitted");
      emitUserStatsUpdated();
      onCompleted(nextAttempt);
    } catch (submitError) {
      if (isQuizSessionExpiredError(submitError)) {
        setError(t("buddy.miniQuiz.errors.expired"));
        await fetchQuiz(questionCount ?? 1);
        return;
      }
      setError(t("buddy.miniQuiz.errors.submitFailed"));
    } finally {
      setIsSubmitting(false);
    }
  }

  function getQuizVoiceTitle(questionText: string) {
    if (!quizSpeech.isSupported) return t("quiz.voice.unsupported");
    if (!quizSpeech.isVoiceEnabled) return t("quiz.voice.disabled");
    if (!questionText.trim()) return t("quiz.voice.empty");
    return t("quiz.voice.readQuestion");
  }

  return (
    <section className={`rounded-[1.5rem] border border-border/70 bg-card/92 shadow-soft ${compact ? "p-3" : "p-4"}`}>
      {isAuthPromptOpen ? <GuestAuthPromptModal description={t("buddy.miniQuiz.guestPrompt")} onClose={() => setIsAuthPromptOpen(false)} /> : null}

      <div className="flex items-center gap-3">
        <div className="grid h-10 w-10 place-items-center rounded-2xl bg-primary text-primary-foreground">
          <Brain size={18} />
        </div>
        <div>
          <p className="text-xs font-black uppercase tracking-[0.14em] text-muted-foreground">{t("buddy.miniQuiz.label")}</p>
          <h3 className="mt-1 text-lg font-black text-foreground">
            {questionCount ? t("buddy.miniQuiz.questionCountTitle", { count: questionCount }) : t("buddy.miniQuiz.title")}
          </h3>
        </div>
      </div>

      {phase === "idle" ? (
        <div className="mt-4 space-y-3">
          <p className="text-sm font-semibold leading-6 text-muted-foreground">{t("buddy.miniQuiz.description")}</p>
          <button className="primary-button w-full justify-center" data-onboarding="buddy-mini-quiz-action" onClick={startMiniQuiz} type="button">
            {t("buddy.miniQuiz.start")}
            <ArrowRight size={16} />
          </button>
        </div>
      ) : null}

      {phase === "selecting" ? (
        <div className="mt-4 space-y-3">
          <p className="text-sm font-semibold leading-6 text-muted-foreground">{t("buddy.miniQuiz.selectPrompt")}</p>
          <div className="grid grid-cols-3 gap-2">
            {[1, 2, 3].map((count) => (
              <button className="secondary-button justify-center" key={count} onClick={() => void fetchQuiz(count as 1 | 2 | 3)} type="button">
                {t("buddy.miniQuiz.questionCountButton", { count })}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {phase === "loading" ? <p className="mt-4 text-sm font-semibold text-muted-foreground">{t("buddy.miniQuiz.loading")}</p> : null}

      {phase === "ready" && quiz ? (
        <div className="mt-4 space-y-3">
          {(quiz.questions ?? []).map((question, index) => {
            const questionText = question.questionText ?? question.question ?? "";
            const speechKey = `mini-quiz-question-${question.id}`;
            const isSpeechDisabled = !quizSpeech.isSupported || !quizSpeech.isVoiceEnabled || !questionText.trim();

            return (
              <div className="rounded-[1.15rem] border border-border/70 bg-muted/25 p-4" key={question.id}>
                <div className="flex items-start gap-3">
                  <p className="min-w-0 flex-1 text-sm font-black text-foreground">
                    {t("quizResult.questionLabel", { index: index + 1 })}. {questionText}
                  </p>
                  <QuizSpeechButton
                    disabled={isSpeechDisabled}
                    isSpeaking={quizSpeech.speakingKey === speechKey}
                    onClick={() => {
                      quizSpeech.speakQuestion({ key: speechKey, text: questionText });
                    }}
                    title={getQuizVoiceTitle(questionText)}
                  />
                </div>
                <div className="mt-3 grid gap-2">
                  {question.options.map((option) => {
                    const isSelected = selectedAnswers[question.id] === option.id;
                    return (
                      <button
                        className={`rounded-2xl border px-3 py-2 text-left text-sm font-semibold transition ${
                          isSelected
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border bg-card hover:border-primary/40 hover:bg-muted"
                        }`}
                        key={option.id}
                        onClick={() => setSelectedAnswers((current) => ({ ...current, [question.id]: option.id }))}
                        type="button"
                      >
                        {option.text ?? option.optionText}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}

          <button className="primary-button w-full justify-center disabled:opacity-55" disabled={!allAnswered || isSubmitting} onClick={() => void handleSubmit()} type="button">
            {isSubmitting ? t("buddy.miniQuiz.submitting") : t("buddy.miniQuiz.submit")}
            <ArrowRight size={16} />
          </button>
        </div>
      ) : null}

      {phase === "submitted" && attempt ? (
        <>
          <div className="mt-4 rounded-[1.2rem] border border-emerald-200 bg-emerald-50 p-4 text-sm font-semibold leading-6 text-emerald-950">
            <div className="flex items-center gap-2 font-black">
              <CheckCircle2 size={16} />
              {t("buddy.miniQuiz.completedTitle")}
            </div>
            <p className="mt-2">
              {t("buddy.miniQuiz.completedSummary", {
                coins: attempt.earnedCoins,
                correct: attempt.correctAnswers,
                total: attempt.totalQuestions,
                xp: attempt.earnedXp,
              })}
            </p>
          </div>

          <div className="mt-4 space-y-3">
            {attempt.answers.map((answer, index) => (
              <div className="rounded-[1.15rem] border border-border/70 bg-muted/25 p-4" key={answer.questionId}>
                <p className="text-sm font-black text-foreground">
                  {t("quizResult.questionLabel", { index: index + 1 })}. {answer.questionText}
                </p>
                <p className="mt-2 text-sm font-semibold text-muted-foreground">
                  {t("quizResult.selectedAnswer")}: {answer.selectedOptionText}
                </p>
                <p className={`mt-1 text-sm font-bold ${answer.isCorrect ? "text-emerald-600" : "text-rose-600"}`}>
                  {answer.isCorrect ? t("buddy.miniQuiz.correct") : `${t("buddy.miniQuiz.incorrectPrefix")} ${answer.correctOptionText}`}
                </p>
                {answer.explanation ? <p className="mt-2 text-sm leading-6 text-muted-foreground">{answer.explanation}</p> : null}
              </div>
            ))}
          </div>

          <button className="secondary-button mt-4 w-full justify-center" onClick={resetQuiz} type="button">
            <RotateCcw size={16} />
            {t("buddy.miniQuiz.retry")}
          </button>
        </>
      ) : null}

      {error ? (
        <div className="mt-4 space-y-3">
          <p className="rounded-xl border border-rose-300/60 bg-rose-100/70 px-4 py-3 text-sm font-bold text-rose-700">{error}</p>
          <button
            className="secondary-button w-full justify-center"
            onClick={() => {
              if (questionCount) {
                void fetchQuiz(questionCount);
                return;
              }
              setError("");
              setPhase("selecting");
            }}
            type="button"
          >
            <RotateCcw size={16} />
            {t("common.retry")}
          </button>
        </div>
      ) : null}
    </section>
  );
}
