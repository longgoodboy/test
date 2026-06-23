import {
  ArrowRight,
  Bot,
  Brain,
  Clock,
  Flame,
  RefreshCw,
  Target,
  TrendingUp,
  Trophy,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { Card } from "../components/Card";
import { StatCard } from "../components/StatCard";
import { localizeRoadmapText } from "../i18n/contentLocalization";
import { ProficiencyCard } from "../features/user-stats/ProficiencyCard";
import { getProgressSummary } from "../services/progressApi";
import type { ProgressSummary } from "../services/types";

const defaultWeekLabels = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];

function localizeStaticLearningText(value: string, language: string) {
  if (!value || !language.startsWith("vi")) return value;

  return value
    .replace(/\bComplete\b/gi, "Hoàn thành")
    .replace(/\bReview\b/gi, "Ôn lại")
    .replace(/\bPractice\b/gi, "Luyện")
    .replace(/\bRead\b/gi, "Đọc")
    .replace(/\bRecommended next steps\b/gi, "Gợi ý bước tiếp theo")
    .replace(/\bGrammar mission\b/gi, "Nhiệm vụ ngữ pháp")
    .replace(/\bGrammar\b/g, "Ngữ pháp")
    .replace(/\bVocabulary\b/g, "Từ vựng")
    .replace(/\bReading\b/g, "Đọc hiểu")
    .replace(/\bquiz\b/gi, "bài quiz");
}

function ProgressPageLoading() {
  return (
    <div className="mx-auto max-w-7xl space-y-6" data-onboarding="progress-statistics">
      <Card className="overflow-hidden p-0">
        <div className="animate-pulse space-y-6 p-6 md:p-8">
          <div className="h-4 w-24 rounded-full bg-muted" />
          <div className="h-10 w-full max-w-3xl rounded-2xl bg-muted" />
          <div className="h-20 w-full max-w-4xl rounded-2xl bg-muted" />
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <div className="h-24 rounded-[1.5rem] bg-muted" key={index} />
            ))}
          </div>
        </div>
      </Card>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.15fr)_380px]">
        <Card className="animate-pulse p-6">
          <div className="h-72 rounded-[1.5rem] bg-muted" />
        </Card>
        <div className="space-y-6">
          <Card className="animate-pulse p-6">
            <div className="h-48 rounded-[1.5rem] bg-muted" />
          </Card>
          <Card className="animate-pulse p-6">
            <div className="h-56 rounded-[1.5rem] bg-muted" />
          </Card>
        </div>
      </div>
    </div>
  );
}

type StatusCardProps = {
  actionLabel?: string;
  description: string;
  onAction?: () => void;
  title: string;
};

function StatusCard({ actionLabel, description, onAction, title }: StatusCardProps) {
  return (
    <Card className="mx-auto max-w-3xl p-8 text-center" data-onboarding="progress-statistics">
      <div className="mx-auto flex max-w-xl flex-col items-center gap-4">
        <div className="primary-soft grid h-14 w-14 place-items-center rounded-3xl text-brand-700 dark:text-violet-200">
          <Bot size={24} />
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-black tracking-tight text-foreground md:text-3xl">{title}</h1>
          <p className="text-sm leading-7 text-muted-foreground md:text-base">{description}</p>
        </div>
        {actionLabel && onAction ? (
          <button className="secondary-button" onClick={onAction} type="button">
            <RefreshCw size={16} />
            {actionLabel}
          </button>
        ) : null}
      </div>
    </Card>
  );
}

type TopicSectionProps = {
  emptyLabel: string;
  items: string[];
  title: string;
  tone: "strong" | "weak";
};

function TopicSection({ emptyLabel, items, title, tone }: TopicSectionProps) {
  const itemClassName =
    tone === "strong"
      ? "success-soft text-emerald-700 dark:text-emerald-200"
      : "warning-soft text-orange-700 dark:text-orange-200";

  return (
    <div className="space-y-3">
      <p className="text-sm font-black text-foreground">{title}</p>
      {items.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {items.map((item) => (
            <span className={`rounded-full px-4 py-2 text-sm font-bold ${itemClassName}`} key={item}>
              {item}
            </span>
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-border/70 bg-muted/30 px-4 py-4 text-sm leading-6 text-muted-foreground">
          {emptyLabel}
        </div>
      )}
    </div>
  );
}

function buildMentorSummary(progress: ProgressSummary, t: (key: string, params?: Record<string, unknown>) => string) {
  const weakTopic = progress.weakTopics[0];
  const strongTopic = progress.strongTopics[0];
  const weeklyXp = (progress.xp7Days ?? progress.weeklyActivity ?? []).reduce((total, value) => total + value, 0);

  if ((progress.quizCompleted ?? progress.totalQuizzes) <= 0) {
    return t("progress.mentorMessages.notEnoughData");
  }

  if (progress.accuracy < 60 && weakTopic) {
    return t("progress.mentorMessages.lowAccuracy", { topic: weakTopic });
  }

  if (weeklyXp <= 0) {
    return t("progress.mentorMessages.noWeeklyXp");
  }

  if (progress.streak >= 3 && strongTopic) {
    return t("progress.mentorMessages.strongStreak", { streak: progress.streak, topic: strongTopic });
  }

  if (weakTopic) {
    return t("progress.mentorMessages.focusWeakness", { topic: weakTopic });
  }

  return t("progress.mentorMessages.stableProgress");
}

export function ProgressPage() {
  const { t, i18n } = useTranslation();
  const { mode } = useAuth();
  const [progress, setProgress] = useState<ProgressSummary | null>(null);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (mode === "guest") {
      setProgress(null);
      setError("");
      setIsLoading(false);
      return;
    }

    let cancelled = false;
    setIsLoading(true);
    setError("");

    getProgressSummary()
      .then((data) => {
        if (cancelled) return;
        setProgress(data);
      })
      .catch(() => {
        if (cancelled) return;
        setProgress(null);
        setError(t("progress.loadingError"));
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [mode, reloadKey, t]);

  const xp7Days = progress?.xp7Days ?? progress?.weeklyActivity ?? [];
  const xp7DayLabels =
    progress?.xp7DayLabels?.length === xp7Days.length ? progress.xp7DayLabels : defaultWeekLabels.slice(-Math.max(xp7Days.length, 0));
  const maxXp = Math.max(...xp7Days, 1);
  const totalWeeklyXp = xp7Days.reduce((total, value) => total + value, 0);
  const hasWeeklyData = xp7Days.some((value) => value > 0);
  const hasTopicData = (progress?.topicProgress?.length ?? 0) > 0;
  const hasRoadmap = (progress?.aiRoadmap?.length ?? 0) > 0;
  const hasAnyLearningData = Boolean(progress && (progress.totalQuizzes > 0 || progress.streak > 0 || totalWeeklyXp > 0 || progress.topicProgress.length > 0));

  const mentorSummary = useMemo(() => (progress ? buildMentorSummary(progress, t) : ""), [progress, t]);

  if (mode === "guest") {
    return (
      <StatusCard
        description={t("progress.status.accountRequiredDescription")}
        title={t("progress.status.accountRequired")}
      />
    );
  }

  if (isLoading) {
    return <ProgressPageLoading />;
  }

  if (error) {
    return (
      <StatusCard
        actionLabel={t("progress.status.retry")}
        description={error}
        onAction={() => setReloadKey((value) => value + 1)}
        title={t("progress.status.loadFailed")}
      />
    );
  }

  if (!progress) {
    return (
      <StatusCard
        actionLabel={t("progress.status.retryAlt")}
        description={t("progress.status.emptyDescription")}
        onAction={() => setReloadKey((value) => value + 1)}
        title={t("progress.status.empty")}
      />
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6" data-onboarding="progress-statistics">
      <section className="hero-surface overflow-hidden rounded-[1.9rem] p-6 md:p-8">
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1.15fr)_360px] xl:items-start">
          <div className="min-w-0 space-y-5">
            <div className="space-y-3">
              <p className="text-xs font-black uppercase tracking-[0.14em] text-muted-foreground">{t("progress.title")}</p>
              <h1 className="max-w-4xl text-3xl font-black tracking-tight text-foreground md:text-5xl">
                {t("progress.heroTitle")}
              </h1>
              <p className="max-w-3xl text-sm leading-7 text-muted-foreground md:text-base">
                {t("progress.heroDescription")}
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-[1.4rem] border border-border/70 bg-background/70 p-4 backdrop-blur">
                <p className="text-xs font-black uppercase tracking-[0.12em] text-muted-foreground">{t("progress.weeklyXpTotal")}</p>
                <p className="mt-2 text-2xl font-black text-foreground">{totalWeeklyXp}</p>
              </div>
              <div className="rounded-[1.4rem] border border-border/70 bg-background/70 p-4 backdrop-blur">
                <p className="text-xs font-black uppercase tracking-[0.12em] text-muted-foreground">{t("progress.currentStreak")}</p>
                <p className="mt-2 text-2xl font-black text-foreground">{progress.streak} {t("common.day", { count: progress.streak })}</p>
              </div>
              <div className="rounded-[1.4rem] border border-border/70 bg-background/70 p-4 backdrop-blur">
                <p className="text-xs font-black uppercase tracking-[0.12em] text-muted-foreground">{t("progress.completedQuiz")}</p>
                <p className="mt-2 text-2xl font-black text-foreground">{progress.quizCompleted ?? progress.totalQuizzes}</p>
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <Link className="primary-button" data-onboarding="progress-action" to="/quiz">
                {t("progress.continueQuiz")}
                <ArrowRight size={16} />
              </Link>
              <Link className="secondary-button" to="/buddy-room">
                {t("progress.openBuddyRoom")}
              </Link>
            </div>
          </div>

          <Card className="h-full min-w-0 border border-white/30 bg-background/75 p-5 shadow-[0_24px_80px_rgba(15,23,42,0.12)] backdrop-blur">
            <div className="flex items-start gap-3">
              <div className="primary-soft grid h-12 w-12 shrink-0 place-items-center rounded-2xl text-brand-700 dark:text-violet-200">
                <Bot size={22} />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-black uppercase tracking-[0.14em] text-muted-foreground">{t("progress.mentorSummary")}</p>
                <h2 className="mt-1 text-xl font-black text-foreground">{t("progress.currentPrioritySummary")}</h2>
              </div>
            </div>
            <p className="mt-4 text-sm leading-7 text-foreground">{mentorSummary}</p>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl bg-muted/80 p-4">
                <p className="text-xs font-black uppercase tracking-[0.12em] text-muted-foreground">{t("progress.topStrength")}</p>
                <p className="mt-2 break-words font-black text-foreground">{progress.strongTopics[0] ?? t("progress.status.empty")}</p>
              </div>
              <div className="rounded-2xl bg-muted/80 p-4">
                <p className="text-xs font-black uppercase tracking-[0.12em] text-muted-foreground">{t("progress.priorityWeakness")}</p>
                <p className="mt-2 break-words font-black text-foreground">{progress.weakTopics[0] ?? t("progress.status.empty")}</p>
              </div>
            </div>
          </Card>
        </div>
      </section>

      <section>
        <ProficiencyCard />
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" data-onboarding="progress-statistics">
        <StatCard icon={Clock} label={t("progress.stats.studyTime")} value={progress.studyTime} tone="blue" />
        <StatCard icon={Trophy} label={t("progress.stats.quizCompleted")} value={String(progress.quizCompleted ?? progress.totalQuizzes)} tone="violet" />
        <StatCard icon={Target} label={t("progress.stats.accuracy")} value={`${progress.accuracy}%`} tone="green" />
        <StatCard icon={Flame} label={t("progress.stats.currentStreak")} value={`${progress.streak} ${t("common.day", { count: progress.streak })}`} tone="orange" />
      </section>

      <section className="grid gap-6 xl:grid-cols-[minmax(0,1.15fr)_380px]">
        <Card className="min-w-0 p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <p className="text-xs font-black uppercase tracking-[0.14em] text-muted-foreground">{t("progress.weeklyChart.title")}</p>
              <h2 className="mt-2 text-2xl font-black text-foreground">{t("progress.weeklyChart.subtitle")}</h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                {t("progress.weeklyChart.description")}
              </p>
            </div>
            <span className="inline-flex w-fit items-center gap-2 rounded-full bg-muted px-3 py-2 text-xs font-black uppercase tracking-[0.12em] text-muted-foreground">
              <TrendingUp size={14} />
              {t("progress.weeklyChart.summary", { value: totalWeeklyXp })}
            </span>
          </div>

          {hasWeeklyData ? (
            <div className="mt-6 grid min-h-[18rem] grid-cols-7 items-end gap-2 rounded-[1.5rem] bg-muted/45 p-4 sm:gap-3 sm:p-5">
              {xp7Days.map((xp, index) => {
                const height = Math.max(18, Math.round((xp / maxXp) * 180));
                return (
                  <div className="flex h-full min-w-0 flex-col justify-end gap-2" key={`${xp}-${index}`}>
                    <span className="truncate text-center text-[11px] font-bold text-muted-foreground sm:text-xs">{xp} XP</span>
                    <div
                      aria-label={`${xp7DayLabels[index] ?? defaultWeekLabels[index] ?? "CN"}: ${xp} XP`}
                      className="rounded-t-[1rem] bg-gradient-to-t from-brand-700 via-violet-500 to-sky-300 shadow-[0_12px_30px_rgba(99,102,241,0.24)] transition-all"
                      style={{ height: `${height}px` }}
                    />
                    <span className="text-center text-xs font-bold text-muted-foreground">
                      {xp7DayLabels[index] ?? defaultWeekLabels[index] ?? "CN"}
                    </span>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="mt-6 rounded-[1.5rem] border border-dashed border-border/70 bg-muted/30 px-5 py-10 text-center">
              <p className="text-base font-black text-foreground">{t("progress.weeklyChart.emptyTitle")}</p>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                {t("progress.weeklyChart.emptyDescription")}
              </p>
            </div>
          )}
        </Card>

        <div className="space-y-6">
          <Card className="min-w-0 p-6">
            <div className="flex items-center gap-3">
              <div className="warning-soft grid h-11 w-11 place-items-center rounded-2xl text-orange-700 dark:text-orange-200">
                <Brain size={20} />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-black uppercase tracking-[0.14em] text-muted-foreground">{t("progress.topics.label")}</p>
                <h2 className="mt-1 text-2xl font-black text-foreground">{t("progress.topics.title")}</h2>
              </div>
            </div>
            <div className="mt-5 space-y-5">
              <TopicSection
                emptyLabel={t("progress.topics.strongEmpty")}
                items={progress.strongTopics}
                title={t("progress.topics.strongTitle")}
                tone="strong"
              />
              <TopicSection
                emptyLabel={t("progress.topics.weakEmpty")}
                items={progress.weakTopics}
                title={t("progress.topics.weakTitle")}
                tone="weak"
              />
              {hasTopicData ? (
                <div className="rounded-2xl border border-border/70 bg-muted/35 p-4">
                  <p className="text-xs font-black uppercase tracking-[0.12em] text-muted-foreground">{t("progress.topics.accuracyByTopic")}</p>
                  <div className="mt-4 space-y-3">
                    {progress.topicProgress.map((topic) => (
                      <div className="space-y-2" key={topic.topic}>
                        <div className="flex items-center justify-between gap-3 text-sm">
                          <span className="min-w-0 break-words font-bold text-foreground">{topic.topic}</span>
                          <span className="shrink-0 font-black text-muted-foreground">{topic.score}%</span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-border/60">
                          <div className="h-full rounded-full bg-gradient-to-r from-brand-700 to-sky-400" style={{ width: `${Math.max(6, topic.score)}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          </Card>

          <Card className="min-w-0 p-6">
            <div className="flex items-center gap-3">
              <div className="primary-soft grid h-11 w-11 place-items-center rounded-2xl text-brand-700 dark:text-violet-200">
                <Bot size={20} />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-black uppercase tracking-[0.14em] text-muted-foreground">{t("progress.roadmap.label")}</p>
                <h2 className="mt-1 text-2xl font-black text-foreground">{t("progress.roadmap.title")}</h2>
              </div>
            </div>
            {hasRoadmap ? (
              <div className="mt-5 space-y-3">
                {progress.aiRoadmap.map((item, index) => (
                  <div className="rounded-2xl border border-border bg-card p-4" key={`${index}-${item}`}>
                    <div className="flex items-start gap-3">
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-muted text-xs font-black text-foreground">
                        {index + 1}
                      </span>
                      <p className="min-w-0 break-words text-sm leading-6 text-foreground">{localizeRoadmapText(item, i18n.language)}</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="mt-5 rounded-2xl border border-dashed border-border/70 bg-muted/30 px-4 py-5 text-sm leading-6 text-muted-foreground">
                {t("progress.roadmap.empty")}
              </div>
            )}
          </Card>
        </div>
      </section>

      {!hasAnyLearningData ? (
        <Card className="border border-dashed border-border/70 bg-muted/20 p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <p className="text-lg font-black text-foreground">{t("progress.insufficientData.title")}</p>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                {t("progress.insufficientData.description")}
              </p>
            </div>
            <Link className="secondary-button" data-onboarding="progress-action" to="/quiz">
              {t("progress.insufficientData.cta")}
            </Link>
          </div>
        </Card>
      ) : null}
    </div>
  );
}
