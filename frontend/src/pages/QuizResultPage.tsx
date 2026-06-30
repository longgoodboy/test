import { ArrowRight, CheckCircle2, Trophy, XCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { Card, GradientCard } from "../components/Card";
import { getQuizAttempt } from "../services/quizzesApi";
import type { QuizAttempt } from "../services/types";


export function QuizResultPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const attemptId = searchParams.get("attemptId");
  const routeAttempt = (location.state as { attempt?: QuizAttempt } | null)?.attempt ?? null;
  const routeAttemptBelongsToUser =
    Boolean(routeAttempt?.userId) && String(routeAttempt?.userId) === String(user?.id ?? "");
  const [attempt, setAttempt] = useState<QuizAttempt | null>(() => (routeAttemptBelongsToUser ? routeAttempt : null));
  const [error, setError] = useState("");

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, [attemptId]);

  useEffect(() => {
    setAttempt(null);

    if (routeAttemptBelongsToUser && (routeAttempt?.attemptId === attemptId || routeAttempt?.id === attemptId)) {
      setAttempt(routeAttempt);
      setError("");
      return;
    }

    if (!attemptId) {
      setError(t("quizResult.errors.missingAttempt"));
      return;
    }

    let cancelled = false;
    getQuizAttempt(attemptId)
      .then((data) => {
        if (!cancelled) {
          setAttempt(data);
          setError("");
        }
      })
      .catch(() => {
        if (!cancelled) {
          navigate("/quiz", { replace: true });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [attemptId, navigate, routeAttempt, routeAttemptBelongsToUser, t, user?.id]);

  if (error) {
    return (
      <Card className="mx-auto max-w-3xl p-6 text-center">
        <p className="font-bold text-rose-600">{error}</p>
        <Link className="primary-button mt-5" to="/quiz">
          {t("quizResult.cta.takeQuiz")}
        </Link>
      </Card>
    );
  }

  if (!attempt) {
    return <Card className="p-6 text-center font-black text-foreground">{t("quizResult.loading")}</Card>;
  }

  const adaptiveResultMode = attempt.adaptivePath?.selectedMode ?? attempt.adaptivePath?.mode;
  const adaptiveResultModeLabel = adaptiveResultMode
    ? t(`quiz.lobby.adaptiveModes.${adaptiveResultMode}`, { defaultValue: adaptiveResultMode })
    : null;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <GradientCard className="p-8 text-center">
        <Trophy className="mx-auto text-amber-500" size={42} />
        <h1 className="mt-4 text-4xl font-black text-foreground">{t("quizResult.title")}</h1>
        <p className="mt-3 text-lg text-muted-foreground">
          {t("quizResult.summary", {
            coins: attempt.earnedCoins,
            correct: attempt.correctAnswers,
            total: attempt.totalQuestions,
            xp: attempt.earnedXp,
          })}
        </p>
      </GradientCard>

      <Card className="p-6">
          <h2 className="text-2xl font-black text-foreground">{t("quizResult.resultSummary")}</h2>
          <div className="mt-5 grid gap-4 md:grid-cols-3">
            {[
              [t("quizResult.cards.accuracy"), `${attempt.percentage}%`],
              [t("quizResult.cards.earnedXp"), `+${attempt.earnedXp} XP`],
              [t("quizResult.cards.earnedCoins"), `+${attempt.earnedCoins} ${t("common.coins").toLowerCase()}`],
            ].map(([label, value]) => (
              <div className="soft-tile rounded-2xl p-4" key={label}>
                <p className="text-sm font-bold text-muted-foreground">{label}</p>
                <p className="mt-2 text-2xl font-black text-foreground">{value}</p>
              </div>
            ))}
          </div>

          {attempt.adaptivePath ? (
            <div className="mt-5 rounded-2xl border border-violet-200 bg-violet-50/80 p-4 dark:border-violet-400/25 dark:bg-[#20253a]">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-black uppercase tracking-[0.12em] text-violet-700 dark:text-violet-200">
                    {t("quizResult.adaptive.label")}
                  </p>
                  <h3 className="mt-1 text-lg font-black text-foreground">{t("quizResult.adaptive.title")}</h3>
                  {adaptiveResultModeLabel || attempt.adaptivePath.selectedTopicName || attempt.adaptivePath.pathMap ? (
                    <p className="mt-1 text-xs font-bold text-muted-foreground">
                      {attempt.adaptivePath.pathMap
                        ? `${t("quiz.lobby.adaptivePartGate", {
                            chapter: attempt.adaptivePath.pathMap.chapter,
                            gate: attempt.adaptivePath.pathMap.gate,
                          })} / `
                        : ""}
                      {[adaptiveResultModeLabel, attempt.adaptivePath.selectedTopicName].filter(Boolean).join(" / ")}
                    </p>
                  ) : null}
                </div>
                <span className="rounded-full bg-violet-500 px-3 py-1 text-xs font-black text-white dark:text-slate-950">
                  {attempt.adaptivePath.nextQuiz?.summary ?? attempt.adaptivePath.baseCefr}
                </span>
              </div>
              <div className="mt-3 grid gap-3 md:grid-cols-3">
                <div className="rounded-xl border border-violet-200/80 bg-white/70 px-3 py-2 dark:border-violet-400/20 dark:bg-slate-950/20">
                  <p className="text-xs font-bold text-muted-foreground">{t("quizResult.adaptive.thisQuiz")}</p>
                  <p className="mt-1 text-sm font-black text-foreground">
                    {attempt.adaptivePath.result
                      ? t("quizResult.adaptive.score", {
                          correct: attempt.adaptivePath.result.correct,
                          total: attempt.adaptivePath.result.total,
                          accuracy: attempt.adaptivePath.result.accuracy,
                        })
                      : `${attempt.percentage}%`}
                  </p>
                </div>
                <div className="rounded-xl border border-violet-200/80 bg-white/70 px-3 py-2 dark:border-violet-400/20 dark:bg-slate-950/20">
                  <p className="text-xs font-bold text-muted-foreground">{t("quizResult.adaptive.probe")}</p>
                  <p className="mt-1 text-sm font-black text-foreground">
                    {attempt.adaptivePath.result?.probeTotal
                      ? t("quizResult.adaptive.probeScore", {
                          correct: attempt.adaptivePath.result.probeCorrect ?? 0,
                          total: attempt.adaptivePath.result.probeTotal,
                          accuracy: attempt.adaptivePath.result.probeAccuracy ?? 0,
                        })
                      : t("quizResult.adaptive.noProbe")}
                  </p>
                </div>
                <div className="rounded-xl border border-violet-200/80 bg-white/70 px-3 py-2 dark:border-violet-400/20 dark:bg-slate-950/20">
                  <p className="text-xs font-bold text-muted-foreground">{t("quizResult.adaptive.nextQuiz")}</p>
                  <p className="mt-1 text-sm font-black text-foreground">{attempt.adaptivePath.nextQuiz?.summary ?? t("quizResult.adaptive.keepLevel")}</p>
                </div>
              </div>
              {attempt.adaptivePath.action || attempt.adaptivePath.message ? (
                <p className="mt-3 text-sm font-semibold leading-6 text-muted-foreground">
                  {attempt.adaptivePath.action
                    ? t(`quizResult.adaptive.actions.${attempt.adaptivePath.action}`, { defaultValue: attempt.adaptivePath.message ?? "" })
                    : attempt.adaptivePath.message}
                </p>
              ) : null}
            </div>
          ) : null}

          <div className="mt-6 space-y-3">
            {attempt.answers.map((answer, index) => (
              <div className="rounded-2xl border border-border bg-card p-4" key={answer.questionId}>
                <div className="flex items-start gap-3">
                  {answer.isCorrect ? <CheckCircle2 className="mt-1 shrink-0 text-emerald-500" size={20} /> : <XCircle className="mt-1 shrink-0 text-rose-500" size={20} />}
                  <div>
                    <p className="font-black text-foreground">
                      {t("quizResult.questionLabel", { index: index + 1 })}. {answer.questionText}
                    </p>
                    <p className="mt-1 text-sm font-semibold text-muted-foreground">
                      {t("quizResult.selectedAnswer")}: {answer.selectedOptionText}
                    </p>
                    {!answer.isCorrect ? <p className="mt-1 text-sm font-semibold text-emerald-600">{t("quizResult.correctAnswer")}: {answer.correctOptionText}</p> : null}
                    {answer.explanation ? <p className="mt-2 text-sm leading-6 text-muted-foreground">{answer.explanation}</p> : null}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-6 flex flex-wrap justify-end gap-3">
            <Link className="secondary-button" to="/quiz">
              {t("quizResult.cta.retry")}
            </Link>
            <Link className="primary-button" to="/dashboard">
              {t("quizResult.cta.backHome")}
              <ArrowRight size={18} />
            </Link>
          </div>
        </Card>
    </div>
  );
}
