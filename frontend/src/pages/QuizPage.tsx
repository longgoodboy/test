import { ArrowRight, BadgeCheck, ChevronLeft, ChevronRight, CheckCircle2, Clock3, Coffee, Sparkles, BookOpen, FolderOpen, Globe2, Headphones, Layers, Pause, Play, PlayCircle, RotateCcw, Search, Square } from "lucide-react";
import { isAxiosError } from "axios";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { QuizPomodoroEntry } from "../components/buddy/QuizPomodoroEntry";
import {
  clearActiveQuizPomodoroSession,
  getQuizPomodoroSessionUserKey,
  readActiveQuizPomodoroSession,
  writeActiveQuizPomodoroSession,
} from "../components/buddy/quizPomodoroBridge";
import { Card } from "../components/Card";
import { QuizSpeechButton } from "../features/quiz/QuizSpeechButton";
import { QuizVoiceSettings } from "../features/quiz/QuizVoiceSettings";
import { useQuizSpeech } from "../features/quiz/useQuizSpeech";
import { useOnboarding } from "../features/onboarding";
import { ONBOARDING_START_QUIZ_SESSION_EVENT } from "../features/onboarding/onboardingStorage";
import { useUserStats } from "../features/user-stats/UserStatsProvider";
import { generateQuiz, getAdaptiveQuizPath, isQuizSessionExpiredError, submitQuizAttempt, getQuizTopics } from "../services/quizzesApi";
import { getProficiencyMe } from "../services/proficiencyApi";
import { emitUserStatsUpdated } from "../services/userStatsEvents";
import { isCanceledRequestError } from "../services/apiClient";
import type { AdaptiveQuizPath, Quiz, UserProficiency } from "../services/types";

const DEFAULT_POMODORO_BREAK_DURATION_SECONDS = 5 * 60;
const POMODORO_BREAK_DURATION_STORAGE_KEY = "study-buddy:pomodoro-break-duration";
const AUTO_LEARN_REVEAL_DELAY_MS = 3000;
const AUTO_LEARN_NEXT_DELAY_MS = 3000;

type ListeningSpeakerGender = "female" | "male";

type ListeningSegment = {
  gender: ListeningSpeakerGender | null;
  text: string;
};

type QuizTopic = { id: string; slug?: string; name: string; description: string };
type VocabularyQuizPhase = "review" | "test";
type VocabularyReviewMode = "manual" | "auto";
type VocabularySelectionKey = `${string}:vocabulary:${string}`;

const FEMALE_VOICE_HINTS = ["female", "zira", "aria", "jenny", "susan", "samantha", "victoria", "girl", "woman"];
const MALE_VOICE_HINTS = ["male", "david", "andrew", "brian", "daniel", "alex", "guy", "man"];

function isEnglishListeningVoice(voice: SpeechSynthesisVoice) {
  const lang = voice.lang.toLowerCase();
  return lang.includes("en-us") || lang.startsWith("en");
}

function resolveListeningVoice(voices: SpeechSynthesisVoice[], gender: ListeningSpeakerGender) {
  const englishVoices = voices.filter(isEnglishListeningVoice);
  const hints = gender === "male" ? MALE_VOICE_HINTS : FEMALE_VOICE_HINTS;
  const hintedVoice = englishVoices.find((voice) => {
    const name = voice.name.toLowerCase();
    return hints.some((hint) => name.includes(hint));
  });

  return hintedVoice ?? englishVoices[0] ?? voices[0] ?? null;
}

function parseListeningSegments(text: string): ListeningSegment[] {
  const speakerOrder: string[] = [];
  const segments: ListeningSegment[] = [];
  const lines = text
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);

  for (const line of lines) {
    const match = line.match(/^([A-Z][A-Za-z .'-]{0,30}):\s*(.+)$/);
    if (!match) {
      const previous = segments[segments.length - 1];
      if (previous) {
        previous.text = `${previous.text} ${line}`.trim();
      } else {
        segments.push({ gender: null, text: line });
      }
      continue;
    }

    const speaker = match[1].trim();
    const spokenText = match[2].trim();
    if (!spokenText) continue;
    if (!speakerOrder.includes(speaker)) {
      speakerOrder.push(speaker);
    }

    const speakerIndex = speakerOrder.indexOf(speaker);
    segments.push({
      gender: speakerIndex % 2 === 0 ? "female" : "male",
      text: spokenText,
    });
  }

  return segments.length ? segments : [{ gender: null, text }];
}

function formatQuizTimeLeft(seconds: number) {
  const safeSeconds = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(safeSeconds / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);
  const remainingSeconds = safeSeconds % 60;

  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, "0")}:${String(remainingSeconds).padStart(2, "0")}`;
  }
  return `${minutes}:${String(remainingSeconds).padStart(2, "0")}`;
}

function hasQuizQuestions(quiz: Quiz | null | undefined): quiz is Quiz {
  return Boolean(quiz?.questions?.length);
}

function buildVocabularySelectionKey(cefrLevel: string, quizMode: string, topicId: string): VocabularySelectionKey | null {
  if (!cefrLevel || quizMode !== "vocabulary" || !topicId) return null;
  return `${cefrLevel}:vocabulary:${topicId}`;
}

function getAdaptiveModeIcon(mode?: string) {
  if (mode === "reading") return Layers;
  if (mode === "listening") return Headphones;
  return BookOpen;
}

function localizeAdaptiveReason(reason: string, isEnglishUi: boolean) {
  if (isEnglishUi) return reason;

  const pickedPracticeMatch = reason.match(/^Buddy Path picked (.+?) with (.+?) to keep your practice balanced\.$/i);
  if (!pickedPracticeMatch) return reason;

  const modeLabel = pickedPracticeMatch[1].trim().toLowerCase();
  const topicName = pickedPracticeMatch[2].trim();
  const localizedMode =
    {
      vocabulary: "từ vựng",
      reading: "đọc",
      listening: "nghe",
    }[modeLabel] ?? pickedPracticeMatch[1].trim();

  return `Buddy Path đã chọn ${localizedMode} với chủ đề ${topicName} để giữ buổi luyện tập của bạn cân bằng.`;
}

function adaptiveNodeClasses(status?: string) {
  if (status === "completed") {
    return "border-violet-400/50 bg-violet-500 text-white shadow-md dark:border-violet-300/40 dark:bg-violet-500 dark:text-slate-950";
  }
  if (status === "active") {
    return "border-sky-300 bg-sky-400 text-slate-950 shadow-[0_0_0_8px_rgba(56,189,248,0.18)] dark:border-sky-200 dark:bg-sky-300";
  }
  return "border-border bg-muted text-muted-foreground";
}


export function QuizPage() {
  const { i18n, t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const { mode, user } = useAuth();
  const onboarding = useOnboarding();
  const { applyStatsSnapshot } = useUserStats();
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, string>>({});
  const [activeQuestionIndex, setActiveQuestionIndex] = useState(0);
  const [isCardFlipped, setIsCardFlipped] = useState(false);
  const [error, setError] = useState("");
  const [masteredVocabularySelectionKey, setMasteredVocabularySelectionKey] = useState<VocabularySelectionKey | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [quizNow, setQuizNow] = useState(() => Date.now());
  const quizSpeech = useQuizSpeech();
  const [listeningPlaybackStatus, setListeningPlaybackStatus] = useState<"idle" | "speaking" | "paused">("idle");
  const [listeningRate, setListeningRate] = useState(0.9);
  const [listeningVoices, setListeningVoices] = useState<SpeechSynthesisVoice[]>([]);
  const listeningPlaybackRequestRef = useRef(0);
  const listeningSegmentIndexRef = useRef(0);
  const onboardingAutoStartRef = useRef(false);
  const autoLearnTransitionKeyRef = useRef("");
  const listeningAudioText = quiz?.passageAudioText || quiz?.passageContent || "";

  // Upgraded Quiz Features: Lobby, CEFR Levels, Modes, and 3D buddy interactions
  const [showLobby, setShowLobby] = useState(true);
  const [showQuizExpiredModal, setShowQuizExpiredModal] = useState(false);
  const [selectedCefr, setSelectedCefr] = useState<"A1" | "A2" | "B1" | "B2" | "">("");
  const [userProficiency, setUserProficiency] = useState<UserProficiency | null>(null);
  const [adaptivePath, setAdaptivePath] = useState<AdaptiveQuizPath | null>(null);
  const [adaptivePathStatus, setAdaptivePathStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [allowAdaptivePreviewDuringOnboarding, setAllowAdaptivePreviewDuringOnboarding] = useState(false);
  const [selectedMode, setSelectedMode] = useState<"vocabulary" | "reading" | "listening">("vocabulary");
  const [listeningType, setListeningType] = useState<"multiple_choice" | "dictation">("multiple_choice");
  const [typedAnswers, setTypedAnswers] = useState<Record<string, string>>({});
  const [vocabularyPhase, setVocabularyPhase] = useState<VocabularyQuizPhase>("review");
  const [vocabularyReviewMode, setVocabularyReviewMode] = useState<VocabularyReviewMode>("manual");
  const [showVocabularyModePicker, setShowVocabularyModePicker] = useState(false);
  const [pendingVocabularyIncludeLearned, setPendingVocabularyIncludeLearned] = useState(false);
  const [reviewedVocabularyCardIds, setReviewedVocabularyCardIds] = useState<string[]>([]);
  const [isAutoLearnPaused, setIsAutoLearnPaused] = useState(false);
  const [autoLearnStage, setAutoLearnStage] = useState<"front" | "back">("front");
  const [autoLearnRemainingMs, setAutoLearnRemainingMs] = useState(AUTO_LEARN_REVEAL_DELAY_MS);
  const [pomodoroBreakDurationSeconds, setPomodoroBreakDurationSeconds] = useState<number>(() => {
    if (typeof window === "undefined") return DEFAULT_POMODORO_BREAK_DURATION_SECONDS;

    const raw = window.localStorage.getItem(POMODORO_BREAK_DURATION_STORAGE_KEY);
    const parsed = raw ? Number(raw) : NaN;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_POMODORO_BREAK_DURATION_SECONDS;
  });
  const [hasUsedPomodoroBreak, setHasUsedPomodoroBreak] = useState(false);

  const [topics, setTopics] = useState<QuizTopic[]>([]);
  const [selectedTopic, setSelectedTopic] = useState<string>("");
  const [topicSearch, setTopicSearch] = useState("");
  const quizSessionUserKey = useMemo(() => getQuizPomodoroSessionUserKey(user?.id, mode), [mode, user?.id]);

  useEffect(() => {
    if (mode === "guest") return;
    const controller = new AbortController();
    getQuizTopics({ signal: controller.signal })
      .then((data) => setTopics(data))
      .catch((err) => {
        if (controller.signal.aborted || isCanceledRequestError(err)) {
          return;
        }
        if (import.meta.env.DEV) {
          console.error("Failed to load topics:", err);
        }
      });
      
    getProficiencyMe({ signal: controller.signal })
      .then((prof) => setUserProficiency(prof))
      .catch((err) => {
        if (controller.signal.aborted || isCanceledRequestError(err)) {
          return;
        }
        if (import.meta.env.DEV) {
          console.error("Failed to load proficiency:", err);
        }
      });

    return () => controller.abort();
  }, [mode]);

  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;

    const updateListeningVoices = () => {
      setListeningVoices(window.speechSynthesis.getVoices());
    };

    updateListeningVoices();
    window.speechSynthesis.addEventListener("voiceschanged", updateListeningVoices);
    return () => {
      window.speechSynthesis.removeEventListener("voiceschanged", updateListeningVoices);
    };
  }, []);


  function triggerBuddyAction(_action: string, _message?: string) {
    // 3D companion is temporarily disabled on the quiz page.
  }


  useEffect(() => {
    if (mode === "guest") return;

    const storedSession = readActiveQuizPomodoroSession(quizSessionUserKey);
    if (hasQuizQuestions(storedSession?.quiz)) {
      setQuiz(storedSession.quiz);
      setSelectedAnswers(storedSession.selectedAnswers);
      setActiveQuestionIndex(storedSession.currentQuestionIndex);
      setHasUsedPomodoroBreak(Boolean(storedSession.hasUsedPomodoroBreak));
      setVocabularyPhase(storedSession.vocabularyPhase ?? "review");
      setVocabularyReviewMode(storedSession.vocabularyReviewMode ?? "manual");
      setReviewedVocabularyCardIds(storedSession.reviewedVocabularyCardIds ?? []);
      if (storedSession.breakDurationSeconds) {
        setPomodoroBreakDurationSeconds(storedSession.breakDurationSeconds);
      }
      setShowLobby(false);
      writeActiveQuizPomodoroSession({
        ...storedSession,
        isOnBreak: false,
        updatedAt: new Date().toISOString(),
      }, quizSessionUserKey);
      return;
    }

    if (storedSession) {
      clearActiveQuizPomodoroSession(quizSessionUserKey);
    }
    setShowLobby(true);
  }, [mode, quizSessionUserKey]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(POMODORO_BREAK_DURATION_STORAGE_KEY, String(pomodoroBreakDurationSeconds));
  }, [pomodoroBreakDurationSeconds]);

  useEffect(() => {
    if (!quiz?.expiresAt) return undefined;

    setQuizNow(Date.now());
    const intervalId = window.setInterval(() => setQuizNow(Date.now()), 1000);
    return () => window.clearInterval(intervalId);
  }, [quiz?.expiresAt]);

  useEffect(() => {
    if (showLobby || !quiz) return;
    const timer = setTimeout(() => {
      triggerBuddyAction("thinking", t("quiz.buddyPrompts.guessBeforeFlip"));
    }, 12000);
    return () => clearTimeout(timer);
  }, [activeQuestionIndex, quiz, showLobby, t]);

  useEffect(() => {
    setIsCardFlipped(false);
  }, [activeQuestionIndex]);

  useEffect(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      listeningPlaybackRequestRef.current += 1;
      window.speechSynthesis.cancel();
    }
    setListeningPlaybackStatus("idle");

    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        listeningPlaybackRequestRef.current += 1;
        window.speechSynthesis.cancel();
      }
    };
  }, [quiz?.id, listeningAudioText]);


  useEffect(() => {
    if (!quiz) return;
    const currentPomodoroSession = readActiveQuizPomodoroSession(quizSessionUserKey);
    if (currentPomodoroSession?.isOnBreak) return;
    writeActiveQuizPomodoroSession({
      breakDurationSeconds: pomodoroBreakDurationSeconds,
      breakRemainingSeconds: pomodoroBreakDurationSeconds,
      currentQuestionIndex: activeQuestionIndex,
      hasUsedPomodoroBreak,
      isBreakPaused: false,
      isOnBreak: false,
      quiz,
      returnTo: "/quiz",
      reviewedVocabularyCardIds,
      selectedAnswers,
      updatedAt: new Date().toISOString(),
      vocabularyPhase,
      vocabularyReviewMode,
    }, quizSessionUserKey);
  }, [activeQuestionIndex, hasUsedPomodoroBreak, pomodoroBreakDurationSeconds, quiz, quizSessionUserKey, reviewedVocabularyCardIds, selectedAnswers, vocabularyPhase, vocabularyReviewMode]);

  useEffect(() => {
    const state = location.state as { restoreQuizSession?: boolean } | null;
    if (!state?.restoreQuizSession) return;

    const storedSession = readActiveQuizPomodoroSession(quizSessionUserKey);
    if (!hasQuizQuestions(storedSession?.quiz)) {
      if (storedSession) {
        clearActiveQuizPomodoroSession(quizSessionUserKey);
      }
      setQuiz(null);
      setShowLobby(true);
      setError(t("quiz.generateFailed"));
      navigate(location.pathname, { replace: true, state: null });
      return;
    }

    setQuiz(storedSession.quiz);
    setSelectedAnswers(storedSession.selectedAnswers);
    setActiveQuestionIndex(storedSession.currentQuestionIndex);
    setHasUsedPomodoroBreak(Boolean(storedSession.hasUsedPomodoroBreak));
    setVocabularyPhase(storedSession.vocabularyPhase ?? "review");
    setVocabularyReviewMode(storedSession.vocabularyReviewMode ?? "manual");
    setReviewedVocabularyCardIds(storedSession.reviewedVocabularyCardIds ?? []);
    if (storedSession.breakDurationSeconds) {
      setPomodoroBreakDurationSeconds(storedSession.breakDurationSeconds);
    }
    navigate(location.pathname, { replace: true, state: null });
  }, [location.pathname, location.state, navigate, quizSessionUserKey]);

  const allAnswered = useMemo(() => {
    const questions = quiz?.questions ?? [];
    const isVocabularyReview = (quiz?.mode === "vocabulary" || !quiz?.mode) && vocabularyPhase === "review";
    if (isVocabularyReview) return false;
    return questions.length > 0 && questions.every((question) => selectedAnswers[question.id]);
  }, [quiz, selectedAnswers, vocabularyPhase]);

  const isEnglishUi = i18n.language.toLowerCase().startsWith("en");

  function getLocalizedTopic(topic: QuizTopic) {
    if (!isEnglishUi) return topic;

    const slugLabel = (topic.slug || topic.name)
      .replace(/[_-]+/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .replace(/\b\w/g, (char) => char.toUpperCase());
    const name = slugLabel || topic.name;

    return {
      ...topic,
      description: t("quiz.lobby.topicDescriptionFallback", { topic: name }),
      name,
    };
  }

  const filteredTopics = useMemo(() => {
    const keyword = topicSearch.trim().toLowerCase();
    if (!keyword) return topics;
    return topics.filter((topic) => {
      const localizedTopic = getLocalizedTopic(topic);
      const name = localizedTopic.name.toLowerCase();
      const description = localizedTopic.description.toLowerCase();
      return name.includes(keyword) || description.includes(keyword);
    });
  }, [isEnglishUi, topicSearch, topics, t]);

  const selectedTopicInfo = useMemo(
    () => topics.find((topic) => topic.id === selectedTopic) ?? null,
    [selectedTopic, topics],
  );
  const selectedTopicDisplay = selectedTopicInfo ? getLocalizedTopic(selectedTopicInfo) : null;
  const selectedQuizCount = selectedCefr === "" ? 10 : selectedMode === "vocabulary" ? 20 : 5;

  useEffect(() => {
    if (selectedCefr !== "" && selectedMode === "vocabulary") return;
    setShowVocabularyModePicker(false);
    setPendingVocabularyIncludeLearned(false);
  }, [selectedCefr, selectedMode]);

  const currentVocabularySelectionKey = buildVocabularySelectionKey(selectedCefr, selectedMode, selectedTopic);
  const canRestartMasteredVocabulary = Boolean(
    currentVocabularySelectionKey && currentVocabularySelectionKey === masteredVocabularySelectionKey,
  );
  const displayedError = canRestartMasteredVocabulary ? t("quiz.vocabulary.masteredTopicLevel") : error;
  const isAdaptiveLobby = selectedCefr === "";
  const isAdaptivePathPending = isAdaptiveLobby && !adaptivePath && adaptivePathStatus !== "error";
  const isAdaptivePathError = isAdaptiveLobby && !adaptivePath && adaptivePathStatus === "error";
  const isAdaptivePathRefreshing = isAdaptiveLobby && Boolean(adaptivePath) && adaptivePathStatus === "loading";
  const adaptiveNextSummary = isAdaptivePathError
    ? t("quiz.lobby.adaptiveUnavailableNext")
    : adaptivePath?.nextQuiz?.summary ?? t("quiz.lobby.adaptiveLoading");
  const adaptiveBaseLevel = adaptivePath?.baseCefr ?? userProficiency?.overallCefr ?? "A1";
  const adaptiveProbeLevel = adaptivePath?.probeCefr ?? null;
  const adaptiveMap = adaptivePath?.pathMap;
  const adaptiveSelectedMode = adaptivePath?.selectedMode ?? adaptivePath?.mode ?? "vocabulary";
  const AdaptiveSelectedModeIcon = isAdaptivePathPending || isAdaptivePathError ? Sparkles : getAdaptiveModeIcon(adaptiveSelectedMode);
  const adaptiveSelectedModeLabel = isAdaptivePathPending
    ? t("quiz.lobby.adaptiveBuildingMode")
    : isAdaptivePathError
      ? t("quiz.lobby.adaptiveUnavailableMode")
      : t(`quiz.lobby.adaptiveModes.${adaptiveSelectedMode}`, {
          defaultValue: adaptiveSelectedMode,
        });
  const adaptiveSelectedTopic = adaptivePath?.selectedTopicName ?? adaptivePath?.nodeTitle ?? t("quiz.lobby.randomTopic");
  const adaptiveHeaderTitle = isAdaptivePathPending
    ? t("quiz.lobby.adaptiveBuildingTitle")
    : isAdaptivePathError
      ? t("quiz.lobby.adaptiveUnavailableTitle")
      : adaptiveSelectedTopic;
  const adaptiveHeaderMeta = isAdaptivePathPending
    ? t("quiz.lobby.adaptiveBuildingStep")
    : isAdaptivePathError
      ? t("quiz.lobby.adaptiveUnavailableStep")
      : t("quiz.lobby.adaptivePartGate", { chapter: adaptiveMap?.chapter ?? 1, gate: adaptiveMap?.gate ?? 1 });
  const adaptiveGate = adaptiveMap?.gate ?? 1;
  const adaptiveGateCount = adaptiveMap?.gateCount ?? 6;
  const adaptiveProgressPercent = isAdaptivePathPending ? 32 : adaptiveMap?.progressPercent ?? 0;
  const adaptiveNodes = adaptiveMap?.nodes ?? [];
  const adaptiveFooterText = isAdaptivePathPending
    ? t("quiz.lobby.adaptiveBuildingHint")
    : isAdaptivePathError
      ? t("quiz.lobby.adaptiveUnavailableHint")
      : adaptivePath?.reason
        ? localizeAdaptiveReason(adaptivePath.reason, isEnglishUi)
        : "";

  useEffect(() => {
    if (mode !== "authenticated" || !user || selectedCefr !== "" || !showLobby) {
      setAdaptivePath(null);
      setAdaptivePathStatus("idle");
      if (!showLobby) {
        return;
      }
      setAllowAdaptivePreviewDuringOnboarding(false);
      return;
    }

    if (onboarding.isOnboardingOpen && !allowAdaptivePreviewDuringOnboarding) {
      setAdaptivePath(null);
      setAdaptivePathStatus("idle");
      return;
    }

    if (!userProficiency || topics.length === 0) {
      setAdaptivePath(null);
      setAdaptivePathStatus("idle");
      return;
    }

    const controller = new AbortController();
    setAdaptivePathStatus("loading");
    getAdaptiveQuizPath(
      {
        count: selectedQuizCount,
      },
      { signal: controller.signal },
    )
      .then((data) => {
        setAdaptivePath(data);
        setAdaptivePathStatus("ready");
      })
      .catch((err) => {
        if (controller.signal.aborted || isCanceledRequestError(err)) return;
        setAdaptivePath(null);
        setAdaptivePathStatus("error");
        if (import.meta.env.DEV) {
          console.error("Failed to load adaptive quiz path:", err);
        }
      });

    return () => controller.abort();
  }, [allowAdaptivePreviewDuringOnboarding, mode, onboarding.isOnboardingOpen, selectedCefr, selectedQuizCount, showLobby, topics.length, user, userProficiency]);

  const questions = quiz?.questions ?? [];
  const activeQuestion = questions[activeQuestionIndex] ?? null;
  const activeQuestionText = activeQuestion?.questionText ?? activeQuestion?.question ?? "";
  const activeFrontText = activeQuestion?.frontText ?? activeQuestionText;
  const activeBackText = activeQuestion?.backText ?? activeQuestion?.options?.[0]?.text ?? "";
  const isActiveVocabularyCard = activeQuestion?.type === "vocabulary_card" || Boolean(activeQuestion?.frontText && activeQuestion?.backText);
  const answeredCount = questions.filter((question) => selectedAnswers[question.id]).length;
  const isVocabularyReviewPhase = (quiz?.mode === "vocabulary" || !quiz?.mode) && vocabularyPhase === "review";
  const isAutoLearnVocabularyReview = isVocabularyReviewPhase && vocabularyReviewMode === "auto";
  const reviewedVocabularyCount = questions.filter((question) => reviewedVocabularyCardIds.includes(question.id)).length;
  const displayedProgressCount = isVocabularyReviewPhase ? reviewedVocabularyCount : answeredCount;
  const progressPercentage = questions.length ? Math.round((displayedProgressCount / questions.length) * 100) : 0;
  const autoLearnStageDurationMs = autoLearnStage === "front" ? AUTO_LEARN_REVEAL_DELAY_MS : AUTO_LEARN_NEXT_DELAY_MS;
  const autoLearnProgressPercentage = Math.max(
    0,
    Math.min(100, Math.round(((autoLearnStageDurationMs - autoLearnRemainingMs) / autoLearnStageDurationMs) * 100)),
  );
  const autoLearnCountdown = Math.max(0, Math.ceil(autoLearnRemainingMs / 1000));
  const isAutoLearnComplete =
    isAutoLearnVocabularyReview &&
    isAutoLearnPaused &&
    autoLearnStage === "back" &&
    autoLearnRemainingMs === 0 &&
    activeQuestionIndex >= questions.length - 1;
  const activeSelectedOptionId = activeQuestion ? selectedAnswers[activeQuestion.id] : undefined;
  const quizExpiresAtMs = quiz?.expiresAt ? Date.parse(quiz.expiresAt) : NaN;
  const quizSecondsLeft = Number.isFinite(quizExpiresAtMs) ? Math.ceil((quizExpiresAtMs - quizNow) / 1000) : null;
  const isQuizExpired = quizSecondsLeft !== null && quizSecondsLeft <= 0;
  const quizTimeLeftLabel = quizSecondsLeft === null ? null : formatQuizTimeLeft(quizSecondsLeft);

  useEffect(() => {
    if (!quiz || showLobby || !isQuizExpired) return;
    handleStopListeningPassage();
    setShowQuizExpiredModal(true);
  }, [isQuizExpired, quiz, showLobby]);

  useEffect(() => {
    if (showLobby || !quiz || hasQuizQuestions(quiz)) return;
    setQuiz(null);
    setShowLobby(true);
    setError(t("quiz.generateFailed"));
  }, [quiz, showLobby, t]);

  useEffect(() => {
    if (!isAutoLearnVocabularyReview || showLobby || !quiz || !activeQuestion) return;
    autoLearnTransitionKeyRef.current = "";
    setAutoLearnStage("front");
    setAutoLearnRemainingMs(AUTO_LEARN_REVEAL_DELAY_MS);
    setIsCardFlipped(false);
    quizSpeech.cancel();
  }, [activeQuestion?.id, isAutoLearnVocabularyReview, quiz?.id, showLobby]);

  useEffect(() => {
    autoLearnTransitionKeyRef.current = "";
  }, [activeQuestion?.id, autoLearnStage]);

  useEffect(() => {
    if (!isAutoLearnVocabularyReview || showLobby || !quiz || !activeQuestion || isAutoLearnPaused || isQuizExpired) return;

    const intervalId = window.setInterval(() => {
      setAutoLearnRemainingMs((current) => Math.max(0, current - 100));
    }, 100);

    return () => window.clearInterval(intervalId);
  }, [activeQuestion, autoLearnStage, isAutoLearnPaused, isAutoLearnVocabularyReview, isQuizExpired, quiz, showLobby]);

  useEffect(() => {
    if (!isAutoLearnVocabularyReview || showLobby || !quiz || !activeQuestion || isAutoLearnPaused || isQuizExpired || autoLearnRemainingMs > 0) return;

    const transitionKey = `${activeQuestion.id}:${activeQuestionIndex}:${autoLearnStage}`;
    if (autoLearnTransitionKeyRef.current === transitionKey) return;
    autoLearnTransitionKeyRef.current = transitionKey;

    if (autoLearnStage === "front") {
      markVocabularyCardReviewed(activeQuestion.id);
      setIsCardFlipped(true);
      setAutoLearnStage("back");
      setAutoLearnRemainingMs(AUTO_LEARN_NEXT_DELAY_MS);
      quizSpeech.speakQuestion({ key: `auto-vocabulary-${activeQuestion.id}`, text: activeFrontText });
      return;
    }

    if (activeQuestionIndex < questions.length - 1) {
      setAutoLearnStage("front");
      setAutoLearnRemainingMs(AUTO_LEARN_REVEAL_DELAY_MS);
      goToQuestion(activeQuestionIndex + 1);
      return;
    }

    setIsAutoLearnPaused(true);
    setAutoLearnRemainingMs(0);
    triggerBuddyAction("peace", t("quiz.buddyPrompts.finalCard"));
  }, [
    activeFrontText,
    activeQuestion,
    activeQuestionIndex,
    autoLearnRemainingMs,
    autoLearnStage,
    isAutoLearnPaused,
    isAutoLearnVocabularyReview,
    isQuizExpired,
    questions.length,
    quiz,
    quizSpeech,
    showLobby,
    t,
  ]);

  function resetListeningSpeechQueue() {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    if (window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
    }
    window.speechSynthesis.cancel();
  }

  function startListeningPassage(rate: number, startIndex = 0) {
    if (typeof window === "undefined" || !("speechSynthesis" in window) || !listeningAudioText.trim()) return;

    listeningPlaybackRequestRef.current += 1;
    const requestId = listeningPlaybackRequestRef.current;
    const segments = parseListeningSegments(listeningAudioText);
    const voices = listeningVoices.length ? listeningVoices : window.speechSynthesis.getVoices();

    function speakSegment(index: number) {
      if (requestId !== listeningPlaybackRequestRef.current) return;
      listeningSegmentIndexRef.current = index;
      const segment = segments[index];
      if (!segment) {
        listeningSegmentIndexRef.current = 0;
        setListeningPlaybackStatus("idle");
        return;
      }

      const utterance = new SpeechSynthesisUtterance(segment.text);
      utterance.lang = "en-US";
      utterance.rate = rate;
      utterance.volume = 1;
      utterance.pitch = segment.gender === "male" ? 0.88 : segment.gender === "female" ? 1.12 : 1;
      if (segment.gender) {
        const voice = resolveListeningVoice(voices, segment.gender);
        if (voice) {
          utterance.voice = voice;
        }
      }
      utterance.onend = () => speakSegment(index + 1);
      utterance.onerror = () => {
        if (requestId === listeningPlaybackRequestRef.current) {
          setListeningPlaybackStatus("idle");
        }
      };
      window.speechSynthesis.speak(utterance);
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }
    }

    resetListeningSpeechQueue();
    setListeningPlaybackStatus("speaking");
    speakSegment(Math.max(0, Math.min(segments.length - 1, startIndex)));
  }

  function handlePlayListeningPassage() {
    if (typeof window === "undefined" || !("speechSynthesis" in window) || !listeningAudioText.trim()) return;

    if (listeningPlaybackStatus === "paused" && window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
      setListeningPlaybackStatus("speaking");
      return;
    }

    startListeningPassage(listeningRate);
  }

  function handleListeningRateChange(nextRate: number) {
    setListeningRate(nextRate);
    if (listeningPlaybackStatus === "speaking" || listeningPlaybackStatus === "paused") {
      startListeningPassage(nextRate, listeningSegmentIndexRef.current);
    }
  }

  function handlePauseListeningPassage() {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.pause();
    setListeningPlaybackStatus("paused");
  }

  function handleStopListeningPassage() {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    listeningPlaybackRequestRef.current += 1;
    listeningSegmentIndexRef.current = 0;
    resetListeningSpeechQueue();
    setListeningPlaybackStatus("idle");
  }

  function isVocabularyMasteredError(errorValue: unknown) {
    if (!isAxiosError(errorValue)) return false;
    return errorValue.response?.data?.details?.code === "VOCABULARY_TOPIC_LEVEL_MASTERED";
  }

  function shouldOfferVocabularyModePicker() {
    return selectedCefr !== "" && selectedMode === "vocabulary";
  }

  function handleRequestStartQuiz(includeLearned = false) {
    if (shouldOfferVocabularyModePicker()) {
      setPendingVocabularyIncludeLearned(includeLearned);
      setShowVocabularyModePicker(true);
      return;
    }
    void handleStartQuiz(includeLearned, "manual");
  }

  function handleChooseVocabularyReviewMode(mode: VocabularyReviewMode) {
    setShowVocabularyModePicker(false);
    void handleStartQuiz(pendingVocabularyIncludeLearned, mode);
    setPendingVocabularyIncludeLearned(false);
  }

  async function handleStartQuiz(
    includeLearned = false,
    nextReviewMode: VocabularyReviewMode = "manual",
    bypassAdaptivePreviewGuard = false,
  ) {
    if (isAdaptivePathPending && !bypassAdaptivePreviewGuard) return;
    const requestedVocabularySelectionKey = buildVocabularySelectionKey(selectedCefr, selectedMode, selectedTopic);
    setError("");
    setMasteredVocabularySelectionKey(null);
    setShowVocabularyModePicker(false);
    setShowQuizExpiredModal(false);
    setIsSubmitting(true);
    handleStopListeningPassage();
    clearActiveQuizPomodoroSession(quizSessionUserKey);
    try {
      const isAdaptiveQuiz = selectedCefr === "";
      const data = await generateQuiz({
        cefrLevel: isAdaptiveQuiz ? undefined : selectedCefr || undefined,
        count: selectedQuizCount,
        mode: isAdaptiveQuiz ? undefined : selectedMode,
        topicId: isAdaptiveQuiz ? undefined : selectedTopic || undefined,
        includeLearned,
        adaptivePath: isAdaptiveQuiz,
      });
      if (!hasQuizQuestions(data)) {
        setShowLobby(true);
        setQuiz(null);
        setError(t("quiz.generateFailed"));
        return;
      }
      setQuiz(data);
      setSelectedAnswers({});
      setActiveQuestionIndex(0);
      setIsCardFlipped(false);
      const nextVocabularyPhase = data.mode === "vocabulary" || (!data.mode && !isAdaptiveQuiz && selectedMode === "vocabulary") ? "review" : "test";
      const nextVocabularyReviewMode = nextVocabularyPhase === "review" ? nextReviewMode : "manual";
      setVocabularyPhase(nextVocabularyPhase);
      setVocabularyReviewMode(nextVocabularyReviewMode);
      setReviewedVocabularyCardIds([]);
      setIsAutoLearnPaused(false);
      setAutoLearnStage("front");
      setAutoLearnRemainingMs(AUTO_LEARN_REVEAL_DELAY_MS);
      setShowLobby(false);
      writeActiveQuizPomodoroSession({
        breakDurationSeconds: pomodoroBreakDurationSeconds,
        breakRemainingSeconds: pomodoroBreakDurationSeconds,
        currentQuestionIndex: 0,
        hasUsedPomodoroBreak: false,
        isBreakPaused: false,
        isOnBreak: false,
        quiz: data,
        reviewedVocabularyCardIds: [],
        returnTo: "/quiz",
        selectedAnswers: {},
        updatedAt: new Date().toISOString(),
        vocabularyPhase: nextVocabularyPhase,
        vocabularyReviewMode: nextVocabularyReviewMode,
      }, quizSessionUserKey);
      setTimeout(() => {
        triggerBuddyAction("greeting", t("quiz.buddyPrompts.ready"));
      }, 500);
    } catch (e) {
      setShowLobby(true);
      setQuiz(null);
      if (isVocabularyMasteredError(e)) {
        setMasteredVocabularySelectionKey(requestedVocabularySelectionKey);
      } else {
        setError(t("quiz.generateFailed"));
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  async function loadFreshQuiz() {
    setShowQuizExpiredModal(false);
    handleStopListeningPassage();
    const isAdaptiveQuiz = selectedCefr === "";
    const data = await generateQuiz({
      cefrLevel: isAdaptiveQuiz ? undefined : selectedCefr || undefined,
      count: selectedQuizCount,
      mode: isAdaptiveQuiz ? undefined : selectedMode,
      topicId: isAdaptiveQuiz ? undefined : selectedTopic || undefined,
      adaptivePath: isAdaptiveQuiz,
    });
    if (!hasQuizQuestions(data)) {
      setShowLobby(true);
      setQuiz(null);
      setError(t("quiz.generateFailed"));
      return;
    }
    setQuiz(data);
    setSelectedAnswers({});
    setActiveQuestionIndex(0);
    setIsCardFlipped(false);
    const nextVocabularyPhase = data.mode === "vocabulary" || (!data.mode && !isAdaptiveQuiz && selectedMode === "vocabulary") ? "review" : "test";
    const nextVocabularyReviewMode = nextVocabularyPhase === "review" ? vocabularyReviewMode : "manual";
    setVocabularyPhase(nextVocabularyPhase);
    setVocabularyReviewMode(nextVocabularyReviewMode);
    setReviewedVocabularyCardIds([]);
    setIsAutoLearnPaused(false);
    setAutoLearnStage("front");
    setAutoLearnRemainingMs(AUTO_LEARN_REVEAL_DELAY_MS);
    writeActiveQuizPomodoroSession({
      breakDurationSeconds: pomodoroBreakDurationSeconds,
      breakRemainingSeconds: pomodoroBreakDurationSeconds,
      currentQuestionIndex: 0,
      hasUsedPomodoroBreak: false,
      isBreakPaused: false,
      isOnBreak: false,
      quiz: data,
      reviewedVocabularyCardIds: [],
      returnTo: "/quiz",
      selectedAnswers: {},
      updatedAt: new Date().toISOString(),
      vocabularyPhase: nextVocabularyPhase,
      vocabularyReviewMode: nextVocabularyReviewMode,
    }, quizSessionUserKey);
    setTimeout(() => {
      triggerBuddyAction("greeting", t("quiz.buddyPrompts.newDeckReady"));
    }, 500);
  }

  async function reloadListeningQuiz() {
    setError("");
    setShowQuizExpiredModal(false);
    setIsSubmitting(true);
    handleStopListeningPassage();
    try {
      const fixedCefrLevel = ((quiz?.cefrLevel as "A1" | "A2" | "B1" | "B2" | undefined) ?? selectedCefr) || undefined;
      const isAdaptiveQuiz = Boolean(quiz?.adaptivePath);
      const data = await generateQuiz({
        cefrLevel: isAdaptiveQuiz ? undefined : fixedCefrLevel,
        count: isAdaptiveQuiz ? 10 : 5,
        mode: isAdaptiveQuiz ? undefined : "listening",
        topicId: isAdaptiveQuiz ? undefined : selectedTopic || undefined,
        adaptivePath: isAdaptiveQuiz,
      });
      if (!hasQuizQuestions(data)) {
        setShowLobby(true);
        setQuiz(null);
        setError(t("quiz.generateFailed"));
        return;
      }
      setQuiz(data);
      setSelectedAnswers({});
      setActiveQuestionIndex(0);
      setIsCardFlipped(false);
      const nextVocabularyPhase = data.mode === "vocabulary" ? "review" : "test";
      setVocabularyPhase(nextVocabularyPhase);
      setVocabularyReviewMode("manual");
      setReviewedVocabularyCardIds([]);
      setShowLobby(false);
      writeActiveQuizPomodoroSession({
        breakDurationSeconds: pomodoroBreakDurationSeconds,
        breakRemainingSeconds: pomodoroBreakDurationSeconds,
        currentQuestionIndex: 0,
        hasUsedPomodoroBreak: false,
        isBreakPaused: false,
        isOnBreak: false,
        quiz: data,
        reviewedVocabularyCardIds: [],
        returnTo: "/quiz",
        selectedAnswers: {},
        updatedAt: new Date().toISOString(),
        vocabularyPhase: nextVocabularyPhase,
        vocabularyReviewMode: "manual",
      }, quizSessionUserKey);
    } catch {
      setError(t("quiz.listening.reloadFailed"));
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleSelectAnswer(questionId: string, optionId: string) {
    setSelectedAnswers((current) => ({ ...current, [questionId]: optionId }));
    const animations = ["clapping", "pose", "peace", "lookAround"];
    const randomAnim = animations[Math.floor(Math.random() * animations.length)];
    triggerBuddyAction(randomAnim, t("quiz.buddyPrompts.answerSelected"));
    const nextIndex = activeQuestionIndex + 1;
    if (nextIndex < questions.length) {
      window.setTimeout(() => {
        setActiveQuestionIndex(nextIndex);
        setIsCardFlipped(false);
      }, 650);
    }
  }

  useEffect(() => {
    if (!showLobby) {
      onboardingAutoStartRef.current = false;
      setAllowAdaptivePreviewDuringOnboarding(false);
      return undefined;
    }

    function handleOnboardingStartQuizSession() {
      if (onboardingAutoStartRef.current || isSubmitting) return;
      onboardingAutoStartRef.current = true;
      setAllowAdaptivePreviewDuringOnboarding(true);
      void handleStartQuiz(false, "manual", true);
    }

    window.addEventListener(ONBOARDING_START_QUIZ_SESSION_EVENT, handleOnboardingStartQuizSession);
    return () => {
      window.removeEventListener(ONBOARDING_START_QUIZ_SESSION_EVENT, handleOnboardingStartQuizSession);
    };
  }, [isSubmitting, showLobby]);

  function markVocabularyCardReviewed(questionId: string) {
    setReviewedVocabularyCardIds((current) => (
      current.includes(questionId) ? current : [...current, questionId]
    ));
  }

  function handleFlipCard() {
    if (isActiveVocabularyCard && activeQuestion) {
      if (!isCardFlipped) {
        markVocabularyCardReviewed(activeQuestion.id);
        setIsCardFlipped(true);
        triggerBuddyAction("surprised", t("quiz.buddyPrompts.revealMeaning"));
        return;
      }
    }
    setIsCardFlipped((current) => !current);
    triggerBuddyAction(
      isCardFlipped ? "lookAround" : "surprised",
      isCardFlipped ? t("quiz.buddyPrompts.frontRecall") : t("quiz.buddyPrompts.revealMeaning"),
    );
  }

  function goToQuestion(nextIndex: number) {
    const safeIndex = Math.max(0, Math.min(questions.length - 1, nextIndex));
    if (safeIndex === activeQuestionIndex) return;
    setActiveQuestionIndex(safeIndex);
    const nextCardNumber = safeIndex + 1;
    if (safeIndex > activeQuestionIndex && nextCardNumber % 5 === 0) {
      triggerBuddyAction("clapping", t("quiz.buddyPrompts.reachedCard", { card: nextCardNumber }));
      return;
    }
    if (safeIndex === questions.length - 1 && safeIndex > activeQuestionIndex) {
      triggerBuddyAction("peace", t("quiz.buddyPrompts.finalCard"));
      return;
    }
    triggerBuddyAction(
      safeIndex > activeQuestionIndex ? "lookAround" : "thinking",
      safeIndex > activeQuestionIndex ? t("quiz.buddyPrompts.nextWord") : t("quiz.buddyPrompts.reviewWord"),
    );
  }

  function handleStartVocabularyTest() {
    if (!quiz) return;
    setVocabularyPhase("test");
    setSelectedAnswers({});
    setActiveQuestionIndex(0);
    setIsCardFlipped(false);
    setIsAutoLearnPaused(false);
    setAutoLearnStage("front");
    setAutoLearnRemainingMs(AUTO_LEARN_REVEAL_DELAY_MS);
    quizSpeech.cancel();
    setError("");
    writeActiveQuizPomodoroSession({
      breakDurationSeconds: pomodoroBreakDurationSeconds,
      breakRemainingSeconds: pomodoroBreakDurationSeconds,
      currentQuestionIndex: 0,
      hasUsedPomodoroBreak,
      isBreakPaused: false,
      isOnBreak: false,
      quiz,
      reviewedVocabularyCardIds,
      returnTo: "/quiz",
      selectedAnswers: {},
      updatedAt: new Date().toISOString(),
      vocabularyPhase: "test",
      vocabularyReviewMode,
    }, quizSessionUserKey);
    triggerBuddyAction("pose", t("quiz.vocabulary.testHint"));
  }

  function handleBackToVocabularyReview() {
    setVocabularyPhase("review");
    setSelectedAnswers({});
    setActiveQuestionIndex(0);
    setIsCardFlipped(false);
    setIsAutoLearnPaused(false);
    setAutoLearnStage("front");
    setAutoLearnRemainingMs(AUTO_LEARN_REVEAL_DELAY_MS);
    quizSpeech.cancel();
    setError("");
  }

  function handleRestartAutoLearn() {
    setActiveQuestionIndex(0);
    setIsCardFlipped(false);
    setReviewedVocabularyCardIds([]);
    setIsAutoLearnPaused(false);
    setAutoLearnStage("front");
    setAutoLearnRemainingMs(AUTO_LEARN_REVEAL_DELAY_MS);
    quizSpeech.cancel();
  }

  function handleSubmitWithBuddy() {
    triggerBuddyAction(allAnswered ? "jump" : "thinking", allAnswered ? t("quiz.buddyPrompts.completed") : t("quiz.buddyPrompts.incomplete"));
    void handleSubmit();
  }

  function handleBackToQuizLobby() {
    handleStopListeningPassage();
    quizSpeech.cancel();
    if (quiz) {
      writeActiveQuizPomodoroSession({
        breakDurationSeconds: pomodoroBreakDurationSeconds,
        breakRemainingSeconds: pomodoroBreakDurationSeconds,
        currentQuestionIndex: activeQuestionIndex,
        hasUsedPomodoroBreak,
        isBreakPaused: false,
        isOnBreak: false,
        quiz,
        reviewedVocabularyCardIds,
        returnTo: "/quiz",
        selectedAnswers,
        updatedAt: new Date().toISOString(),
        vocabularyPhase,
        vocabularyReviewMode,
      }, quizSessionUserKey);
    }
    setShowLobby(true);
    setQuiz(null);
  }

  function handleTypeAnswer(questionId: string, text: string, options: any[]) {
    setTypedAnswers((current) => ({ ...current, [questionId]: text }));
    
    const entered = text.trim().toLowerCase();
    const matched = options.find(
      (opt) => (opt.text ?? opt.optionText ?? "").trim().toLowerCase() === entered
    );
    
    setSelectedAnswers((current) => ({
      ...current,
      [questionId]: matched ? matched.id : "wrong-answer-id-" + text,
    }));
    
    if (text.length % 3 === 0) {
      triggerBuddyAction("thinking", t("quiz.buddyPrompts.watchingAnswer"));
    }
  }



  async function handleSubmit() {
    if (!quiz) return;
    if (!allAnswered) {
      setError(t("quiz.needAllAnswers"));
      return;
    }
    if (isQuizExpired) {
      setError(t("quiz.expiredKeepCurrent"));
      return;
    }

    setError("");
    setIsSubmitting(true);
    try {
      const attempt = await submitQuizAttempt(
        quiz.quizId ?? quiz.id,
        Object.entries(selectedAnswers).map(([questionId, selectedOptionId]) => ({ questionId, selectedOptionId })),
        quiz.submissionToken,
      );
      if (attempt.userStats) {
        applyStatsSnapshot(attempt.userStats, { levelUp: attempt.levelUp ?? null });
      }
      emitUserStatsUpdated();
      clearActiveQuizPomodoroSession(quizSessionUserKey);
      navigate(`/quiz-result?attemptId=${attempt.attemptId}`, { state: { attempt } });
    } catch (submitError) {
      if (isQuizSessionExpiredError(submitError)) {
        setError(t("quiz.expiredKeepCurrent"));
        return;
      }
      setError(t("quiz.submitFailed"));
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleCloseQuizExpiredModal() {
    handleStopListeningPassage();
    quizSpeech.cancel();
    setShowQuizExpiredModal(false);
    setShowLobby(true);
    setQuiz(null);
    setSelectedAnswers({});
    setActiveQuestionIndex(0);
    setIsCardFlipped(false);
    setError("");
    clearActiveQuizPomodoroSession(quizSessionUserKey);
  }

  function handleStartBreak() {
    if (!quiz || hasUsedPomodoroBreak) return;

    handleStopListeningPassage();
    quizSpeech.cancel();
    setHasUsedPomodoroBreak(true);
    const safeQuizRemainingSeconds = Math.max(0, quizSecondsLeft ?? 0);
    writeActiveQuizPomodoroSession({
      breakDurationSeconds: pomodoroBreakDurationSeconds,
      breakEndsAt: new Date(Date.now() + pomodoroBreakDurationSeconds * 1000).toISOString(),
      breakRemainingSeconds: pomodoroBreakDurationSeconds,
      currentQuestionIndex: activeQuestionIndex,
      hasUsedPomodoroBreak: true,
      isBreakPaused: false,
      isOnBreak: true,
      quiz,
      quizRemainingSeconds: safeQuizRemainingSeconds,
      reviewedVocabularyCardIds,
      returnTo: "/quiz",
      selectedAnswers,
      updatedAt: new Date().toISOString(),
      vocabularyPhase,
      vocabularyReviewMode,
    }, quizSessionUserKey);

    navigate("/buddy-room", {
      state: {
        mode: "pomodoro-break",
        returnTo: "/quiz",
      },
    });
  }

  function getQuizVoiceTitle(questionText: string) {
    if (!quizSpeech.isSupported) {
      return t("quiz.voice.unsupported");
    }
    if (!quizSpeech.isVoiceEnabled) {
      return t("quiz.voice.disabled");
    }
    if (!questionText.trim()) {
      return t("quiz.voice.empty");
    }
    return t("quiz.voice.readQuestion");
  }

  if (mode === "guest") {
    return <Card className="p-6 text-center font-bold text-muted-foreground" data-onboarding="quiz-page">{t("quiz.guestMessage")}</Card>;
  }

  if (showLobby) {
    const vocabularyModePickerModal = showVocabularyModePicker ? (
      <div aria-modal="true" className="fixed inset-0 z-[100000] grid place-items-center bg-slate-950/55 px-4 py-6 backdrop-blur-sm" role="dialog">
        <div className="w-full max-w-3xl rounded-[1.35rem] border border-border bg-card p-5 text-card-foreground shadow-[0_24px_80px_rgba(15,23,42,0.35)] md:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border/60 pb-4">
            <div className="min-w-0">
              <span className="soft-chip">{t("quiz.vocabulary.modePickerBadge")}</span>
              <h2 className="mt-3 text-2xl font-black leading-tight text-foreground">{t("quiz.vocabulary.modePickerTitle")}</h2>
              <p className="mt-2 max-w-2xl text-sm font-semibold leading-6 text-muted-foreground">
                {t("quiz.vocabulary.modePickerDescription")}
              </p>
            </div>
            <button
              className="secondary-button h-10 px-4 py-0"
              onClick={() => {
                setShowVocabularyModePicker(false);
                setPendingVocabularyIncludeLearned(false);
              }}
              type="button"
            >
              {t("quiz.vocabulary.modePickerCancel")}
            </button>
          </div>

          <div className="mt-5 grid gap-3 md:grid-cols-2">
            <button
              className="group min-h-[172px] rounded-2xl border border-cyan-200 bg-cyan-50/80 p-5 text-left transition hover:-translate-y-0.5 hover:border-cyan-300 hover:bg-cyan-50 dark:border-cyan-400/25 dark:bg-cyan-400/10 dark:hover:bg-cyan-400/15"
              disabled={isSubmitting}
              onClick={() => handleChooseVocabularyReviewMode("auto")}
              type="button"
            >
              <span className="grid h-11 w-11 place-items-center rounded-2xl bg-cyan-500 text-white shadow-sm">
                <Play size={20} />
              </span>
              <h3 className="mt-4 text-xl font-black text-foreground">{t("quiz.vocabulary.modePickerAutoTitle")}</h3>
              <p className="mt-2 text-sm font-semibold leading-6 text-muted-foreground">
                {t("quiz.vocabulary.modePickerAutoDescription")}
              </p>
              <span className="mt-4 inline-flex items-center gap-2 text-sm font-black text-cyan-700 dark:text-cyan-200">
                {t("quiz.vocabulary.modePickerChoose")}
                <ArrowRight size={16} />
              </span>
            </button>

            <button
              className="group min-h-[172px] rounded-2xl border border-border bg-background/85 p-5 text-left transition hover:-translate-y-0.5 hover:border-primary/35 hover:bg-muted/70"
              disabled={isSubmitting}
              onClick={() => handleChooseVocabularyReviewMode("manual")}
              type="button"
            >
              <span className="grid h-11 w-11 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-sm">
                <RotateCcw size={20} />
              </span>
              <h3 className="mt-4 text-xl font-black text-foreground">{t("quiz.vocabulary.modePickerManualTitle")}</h3>
              <p className="mt-2 text-sm font-semibold leading-6 text-muted-foreground">
                {t("quiz.vocabulary.modePickerManualDescription")}
              </p>
              <span className="mt-4 inline-flex items-center gap-2 text-sm font-black text-primary">
                {t("quiz.vocabulary.modePickerChoose")}
                <ArrowRight size={16} />
              </span>
            </button>
          </div>
        </div>
      </div>
    ) : null;

    return (
      <div className="grid gap-6">
        {vocabularyModePickerModal}
        <Card className="p-6 md:p-8" data-onboarding="quiz-lobby">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border/60 pb-6">
            <div>
              <span className="soft-chip">{t("quiz.lobby.badge")}</span>
              <h1 className="mt-2 text-3xl font-black text-foreground">{t("quiz.lobby.title")}</h1>
              <p className="mt-1 text-muted-foreground text-sm">
                {t("quiz.lobby.description")}
              </p>
            </div>
            <div className="primary-soft rounded-2xl px-4 py-3 text-right text-sm font-bold text-brand-700 dark:text-violet-200">
              <Sparkles className="inline-block mr-1" size={16} />
              {t("quiz.lobby.goal")}
            </div>
          </div>

          <div className="mt-8 space-y-6">
            {/* CEFR Level Selection */}
            <div>
              <label className="text-sm font-black uppercase tracking-wider text-muted-foreground block mb-3">
                {t("quiz.lobby.cefrLabel")}
              </label>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
                <button
                  onClick={() => setSelectedCefr("")}
                  type="button"
                  className={`rounded-2xl border px-4 py-4 text-center font-black transition ${
                    selectedCefr === ""
                      ? "border-primary bg-primary text-primary-foreground shadow-md"
                      : "border-border bg-card/88 text-foreground hover:border-primary/40 hover:bg-muted"
                  }`}
                >
                  <p className={`text-lg ${selectedCefr === "" ? "text-primary-foreground" : "text-primary"}`}>{t("quiz.lobby.autoLevel")}</p>
                  <p className="text-[10px] opacity-70 font-semibold mt-0.5">
                    {t("quiz.lobby.adaptiveCardSubtitle", { level: adaptiveBaseLevel })}
                  </p>
                </button>
                {(["A1", "A2", "B1", "B2"] as const).map((level) => {
                  const isSelected = selectedCefr === level;
                  return (
                    <button
                      key={level}
                      onClick={() => setSelectedCefr(level)}
                      type="button"
                      className={`rounded-2xl border px-4 py-4 text-center font-black transition ${
                        isSelected
                          ? "border-primary bg-primary text-primary-foreground shadow-md"
                          : "border-border bg-card/88 text-foreground hover:border-primary/40 hover:bg-muted"
                      }`}
                    >
                      <p className="text-lg">{level}</p>
                      <p className="text-[10px] opacity-70 font-semibold mt-0.5">
                        {t(`quiz.lobby.levels.${level}`)}
                      </p>
                    </button>
                  );
                })}
              </div>
              {selectedCefr === "" ? (
                <div className="mt-4 overflow-hidden rounded-[1.35rem] border border-violet-200/80 bg-violet-50/70 shadow-sm dark:border-violet-400/25 dark:bg-[#1d2436]">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-violet-300/35 bg-violet-500 px-4 py-3 text-white dark:border-violet-300/20 dark:bg-violet-500">
                    <div className="min-w-0">
                      <p className="text-[11px] font-black uppercase tracking-[0.14em] text-white/75 dark:text-slate-950/65">
                        {adaptiveHeaderMeta}
                      </p>
                      <h3 className="mt-0.5 truncate text-lg font-black text-white dark:text-slate-950">
                        {adaptiveHeaderTitle}
                      </h3>
                    </div>
                    <div className="flex items-center gap-2 rounded-full bg-white/18 px-3 py-1.5 text-xs font-black text-white dark:bg-slate-950/10 dark:text-slate-950">
                      <AdaptiveSelectedModeIcon className={isAdaptivePathPending ? "animate-pulse" : undefined} size={15} />
                      {adaptiveSelectedModeLabel}
                      {isAdaptivePathRefreshing ? <span className="ml-1 opacity-75">{t("quiz.lobby.adaptiveRefreshing")}</span> : null}
                    </div>
                  </div>

                  <div className="grid gap-4 p-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(280px,0.8fr)]">
                    <div className="rounded-2xl border border-violet-200/70 bg-white/70 p-4 dark:border-violet-400/20 dark:bg-slate-950/20">
                      <div className="flex items-center justify-between gap-3">
                        <p className="text-xs font-black uppercase tracking-[0.12em] text-violet-700 dark:text-violet-200">
                          {t("quiz.lobby.adaptivePanelLabel")}
                        </p>
                        <span className="rounded-full bg-violet-100 px-3 py-1 text-xs font-black text-violet-700 dark:bg-violet-400/18 dark:text-violet-100">
                          {t("quiz.lobby.adaptiveQuestionCount", { count: selectedQuizCount })}
                        </span>
                      </div>

                      <div className="mt-4 h-2 rounded-full bg-violet-100 dark:bg-slate-900/70">
                        <div
                          className={`h-full rounded-full bg-violet-500 transition-all dark:bg-violet-400 ${isAdaptivePathPending ? "animate-pulse" : ""}`}
                          style={{ width: `${adaptiveProgressPercent}%` }}
                        />
                      </div>
                      <div className="mt-2 flex items-center justify-between text-[11px] font-black uppercase tracking-[0.08em] text-muted-foreground">
                        <span>{t("quiz.lobby.adaptiveProgress")}</span>
                        <span>{adaptiveGate}/{adaptiveGateCount}</span>
                      </div>

                      <div className="mt-5 grid grid-cols-3 gap-x-3 gap-y-5 sm:grid-cols-6">
                        {isAdaptivePathPending || isAdaptivePathError ? (
                          Array.from({ length: adaptiveGateCount }, (_, index) => (
                            <div className="flex min-w-0 flex-col items-center text-center" key={`adaptive-loading-${index + 1}`}>
                              <div
                                className={`h-14 w-14 rounded-full border-2 ${
                                  index === 0 && isAdaptivePathPending
                                    ? "border-sky-300 bg-sky-300/80 shadow-[0_0_0_8px_rgba(56,189,248,0.14)]"
                                    : "border-border bg-muted"
                                } ${isAdaptivePathPending ? "animate-pulse" : ""}`}
                              />
                              <div className={`mt-2 h-3 w-10 rounded-full bg-muted ${isAdaptivePathPending ? "animate-pulse" : ""}`} />
                              {index === 0 ? <div className={`mt-1 h-2 w-12 rounded-full bg-violet-200 dark:bg-violet-400/25 ${isAdaptivePathPending ? "animate-pulse" : ""}`} /> : null}
                            </div>
                          ))
                        ) : (adaptiveNodes.length ? adaptiveNodes : Array.from({ length: adaptiveGateCount }, (_, index) => ({
                            id: `fallback-${index + 1}`,
                            label: `${index + 1}`,
                            status: index + 1 === adaptiveGate ? "active" : index + 1 < adaptiveGate ? "completed" : "locked",
                            mode: index + 1 === adaptiveGate ? adaptiveSelectedMode : "vocabulary",
                            topicName: null,
                          }))).map((node) => {
                          const NodeIcon = getAdaptiveModeIcon(node.mode);
                          const isActiveNode = node.status === "active";
                          return (
                            <div className="flex min-w-0 flex-col items-center text-center" key={node.id}>
                              <div className={`grid h-14 w-14 place-items-center rounded-full border-2 transition ${adaptiveNodeClasses(node.status)}`}>
                                {node.status === "completed" ? <CheckCircle2 size={21} /> : <NodeIcon size={21} />}
                              </div>
                              <p className={`mt-2 max-w-full truncate text-[11px] font-black ${isActiveNode ? "text-foreground" : "text-muted-foreground"}`}>
                                {node.label}
                              </p>
                              {isActiveNode ? (
                                <p className="mt-0.5 max-w-full truncate text-[10px] font-bold text-violet-700 dark:text-violet-200">
                                  {node.topicName ?? adaptiveSelectedTopic}
                                </p>
                              ) : null}
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-1">
                      <div className="rounded-2xl border border-violet-200/70 bg-white/70 px-3 py-3 dark:border-violet-400/20 dark:bg-slate-950/20">
                        <p className="text-xs font-bold text-muted-foreground">{t("quiz.lobby.adaptiveNextQuiz")}</p>
                        <p className="mt-1 text-sm font-black text-foreground">{adaptiveNextSummary}</p>
                      </div>
                      <div className="rounded-2xl border border-violet-200/70 bg-white/70 px-3 py-3 dark:border-violet-400/20 dark:bg-slate-950/20">
                        <p className="text-xs font-bold text-muted-foreground">{t("quiz.lobby.adaptiveCurrent", { level: adaptiveBaseLevel })}</p>
                        <p className="mt-1 text-sm font-black text-foreground">
                          {isAdaptivePathPending
                            ? t("quiz.lobby.adaptiveBuildingProbe")
                            : isAdaptivePathError
                              ? t("quiz.lobby.adaptiveUnavailableProbe")
                              : adaptiveProbeLevel
                                ? t("quiz.lobby.adaptiveProbe", { level: adaptiveProbeLevel })
                                : t("quiz.lobby.adaptiveNoProbe")}
                        </p>
                      </div>
                      <div className="rounded-2xl border border-violet-200/70 bg-white/70 px-3 py-3 dark:border-violet-400/20 dark:bg-slate-950/20">
                        <p className="text-xs font-bold text-muted-foreground">{t("quiz.lobby.adaptiveSignal")}</p>
                        <p className="mt-1 text-sm font-black text-foreground">
                          {isAdaptivePathPending
                            ? t("quiz.lobby.adaptiveBuildingSignal")
                            : isAdaptivePathError
                              ? t("quiz.lobby.adaptiveUnavailableSignal")
                              : adaptivePath?.lastAccuracy != null
                            ? t("quiz.lobby.adaptiveLastAccuracy", { accuracy: Math.round(adaptivePath.lastAccuracy) })
                            : t("quiz.lobby.adaptiveNoHistory")}
                        </p>
                      </div>
                    </div>
                  </div>

                  {adaptiveFooterText ? (
                    <p className="border-t border-violet-200/70 px-4 py-3 text-xs font-semibold leading-5 text-muted-foreground dark:border-violet-400/20">
                      {adaptiveFooterText}
                    </p>
                  ) : null}
                </div>
              ) : null}
            </div>

            {/* Mode Selection */}
            <div className={selectedCefr === "" ? "hidden" : undefined}>
              <label className="text-sm font-black uppercase tracking-wider text-muted-foreground block mb-3">
                {t("quiz.lobby.modeLabel")}
              </label>
              <div className="grid gap-4 md:grid-cols-3">
                {[
                  { id: "vocabulary", descKey: "quiz.lobby.modes.vocabulary", icon: BookOpen },
                  { id: "reading", descKey: "quiz.lobby.modes.reading", icon: Layers },
                  { id: "listening", descKey: "quiz.lobby.modes.listening", icon: Headphones },
                ].map((m) => {
                  const isSelected = selectedMode === m.id;
                  const Icon = m.icon;
                  return (
                    <button
                      key={m.id}
                      onClick={() => setSelectedMode(m.id as any)}
                      type="button"
                      className={`rounded-2xl border p-4 text-left transition flex flex-col justify-between min-h-[100px] ${
                        isSelected
                          ? "border-primary bg-primary/5 ring-1 ring-primary/20"
                          : "border-border bg-card/88 text-foreground hover:border-primary/40 hover:bg-muted"
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <span className={`text-xs font-black uppercase tracking-wider ${isSelected ? "text-primary" : "text-muted-foreground"} flex items-center gap-1.5`}>
                            <Icon size={14} />
                            {m.id}
                          </span>
                          {isSelected && <CheckCircle2 className="text-primary" size={16} />}
                        </div>
                      </div>
                      <p className="mt-3 text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                        {t(m.descKey)}
                      </p>
                    </button>
                  );
                })}
              </div>

            </div>

            {/* Topic Selection */}
            <div className={selectedCefr === "" ? "hidden" : undefined}>
              <label className="text-sm font-black uppercase tracking-wider text-muted-foreground block mb-3">
                {t("quiz.lobby.topicLabel")}
              </label>
              <div className="rounded-[1.35rem] border border-border/80 bg-card/70 p-3 shadow-sm">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs font-semibold text-muted-foreground">
                    {t("quiz.lobby.topicHint")}
                  </p>
                  <span className="soft-chip text-xs">
                    {selectedTopicDisplay ? selectedTopicDisplay.name : t("quiz.lobby.randomTopic")}
                  </span>
                </div>

                <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_220px]">
                  <button
                    aria-pressed={!selectedTopic}
                    className={`flex min-h-[72px] items-center gap-3 rounded-2xl border px-4 py-3 text-left transition ${
                      !selectedTopic
                        ? "border-primary bg-primary text-primary-foreground shadow-md"
                        : "border-border bg-card/90 text-foreground hover:border-primary/40 hover:bg-muted"
                    }`}
                    onClick={() => setSelectedTopic("")}
                    type="button"
                  >
                    <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${!selectedTopic ? "bg-white/18" : "primary-soft text-primary"}`}>
                      <Globe2 size={19} />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-black">{t("quiz.lobby.allTopics")}</span>
                      <span className={`mt-1 block text-xs font-semibold leading-5 ${!selectedTopic ? "text-primary-foreground/78" : "text-muted-foreground"}`}>
                        {t("quiz.lobby.allTopicsHint")}
                      </span>
                    </span>
                    {!selectedTopic && <CheckCircle2 className="ml-auto shrink-0" size={18} />}
                  </button>

                  <label className="relative block">
                    <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={16} />
                    <input
                      className="h-full min-h-[48px] w-full rounded-2xl border border-border bg-background/80 px-10 py-3 text-sm font-semibold text-foreground outline-none placeholder:text-muted-foreground focus:border-primary"
                      onChange={(event) => setTopicSearch(event.target.value)}
                      placeholder={t("quiz.lobby.searchTopic")}
                      type="search"
                      value={topicSearch}
                    />
                  </label>
                </div>

                <div className="mt-3 grid max-h-[260px] gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
                  {filteredTopics.map((topic) => {
                    const isSelected = selectedTopic === topic.id;
                    const localizedTopic = getLocalizedTopic(topic);
                    return (
                      <button
                        aria-pressed={isSelected}
                        className={`group flex min-h-[78px] items-start gap-3 rounded-2xl border px-3.5 py-3 text-left transition ${
                          isSelected
                            ? "border-primary bg-primary/10 ring-1 ring-primary/20"
                            : "border-border/75 bg-card/80 hover:border-primary/35 hover:bg-muted/70"
                        }`}
                        key={topic.id}
                        onClick={() => setSelectedTopic(topic.id)}
                        type="button"
                      >
                        <span className={`mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl ${
                          isSelected ? "bg-primary text-primary-foreground" : "primary-soft text-primary"
                        }`}>
                          <FolderOpen size={17} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-black text-foreground">{localizedTopic.name}</span>
                          <span className="mt-1 line-clamp-2 block text-xs font-semibold leading-5 text-muted-foreground">
                            {localizedTopic.description}
                          </span>
                        </span>
                        {isSelected && <CheckCircle2 className="mt-1 shrink-0 text-primary" size={17} />}
                      </button>
                    );
                  })}
                </div>

                {topics.length === 0 ? (
                  <p className="mt-3 rounded-2xl border border-dashed border-border bg-muted/40 px-4 py-3 text-sm font-semibold text-muted-foreground">
                    {t("quiz.lobby.topicsUnavailable")}
                  </p>
                ) : filteredTopics.length === 0 ? (
                  <p className="mt-3 rounded-2xl border border-dashed border-border bg-muted/40 px-4 py-3 text-sm font-semibold text-muted-foreground">
                    {t("quiz.lobby.noTopics")}
                  </p>
                ) : null}

                <select
                  value={selectedTopic}
                  onChange={(e) => setSelectedTopic(e.target.value)}
                  className="hidden"
                >
                  <option value="">{t("quiz.lobby.allTopicsSelect")}</option>
                  {topics.map((t) => (
                    <option key={t.id} value={t.id}>
                      📂 {t.name} ({t.description})
                    </option>
                  ))}
                </select>
                <div className="hidden">
                  <svg className="fill-current h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20">
                    <path d="M9.293 12.95l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z"/>
                  </svg>
                </div>
              </div>
            </div>

          </div>

          {displayedError && (
            <div
              className={`mt-6 rounded-xl border px-4 py-3 text-sm font-bold ${
                canRestartMasteredVocabulary
                  ? "border-violet-200 bg-violet-50 text-violet-800 dark:border-violet-400/35 dark:bg-[#20253a] dark:text-violet-100 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]"
                  : "border-rose-300/60 bg-rose-100/70 text-rose-700"
              }`}
            >
              <p className="flex items-start gap-2">
                {canRestartMasteredVocabulary ? <CheckCircle2 className="mt-0.5 shrink-0" size={16} /> : null}
                <span>{displayedError}</span>
              </p>
              {canRestartMasteredVocabulary && (
                <button
                  className="mt-3 inline-flex h-10 items-center gap-2 rounded-xl bg-violet-500 px-4 text-sm font-black text-white transition hover:bg-violet-600 disabled:opacity-55 dark:bg-violet-500 dark:text-slate-950 dark:hover:bg-violet-400"
                  disabled={isSubmitting}
                  onClick={() => handleRequestStartQuiz(true)}
                  type="button"
                >
                  <RotateCcw size={16} />
                  {isSubmitting ? t("quiz.lobby.creating") : t("quiz.vocabulary.restartMastered")}
                </button>
              )}
            </div>
          )}

          <div className="mt-8 flex justify-end gap-3 border-t border-border/60 pt-6">
            <button
              data-onboarding="quiz-action"
              onClick={() => handleRequestStartQuiz()}
              disabled={isSubmitting || isAdaptivePathPending}
              className="primary-button font-black text-base px-8 py-3.5 rounded-2xl shadow-lg disabled:opacity-55"
              type="button"
            >
              {isSubmitting
                ? t("quiz.lobby.creating")
                : isAdaptivePathPending
                  ? t("quiz.lobby.adaptivePreparing")
                  : t("quiz.lobby.start")}
              <ArrowRight size={18} />
            </button>
          </div>
        </Card>

        <Card className="p-6 md:p-8">
          <div className="flex flex-col gap-4 rounded-[1.4rem] border border-border/80 bg-card/94 shadow-soft sm:p-1">
            <div className="flex flex-col gap-3">
              <div className="min-w-0 flex-1">
                <p className="inline-flex items-center gap-2 rounded-full bg-amber-100/90 px-3 py-1 text-[11px] font-black uppercase tracking-[0.14em] text-amber-900 shadow-sm">
                  <Coffee size={13} /> {t("buddy.pomodoro.badge")}
                </p>
                <h3 className="mt-3 text-lg font-black leading-tight text-foreground sm:text-[1.25rem]">{t("buddy.pomodoro.title")}</h3>
                <p className="mt-1 max-w-md text-sm font-semibold leading-6 text-muted-foreground">
                  {t("onboarding.pomodoroMessage")}
                </p>
              </div>

              <div className="rounded-[1.15rem] border border-amber-200/80 bg-amber-50/90 px-4 py-3 text-amber-950 shadow-sm">
                <div className="flex items-end justify-between gap-3">
                  <p className="min-w-0 text-[11px] font-black uppercase tracking-[0.12em] text-amber-800/80">{t("quiz.lobby.badge")}</p>
                  <p className="shrink-0 text-2xl font-black tabular-nums leading-none sm:text-[1.75rem]">05:00</p>
                </div>
              </div>
            </div>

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

            <button
              className="primary-button h-12 w-full justify-center rounded-[1rem] text-sm font-black shadow-[0_16px_36px_rgba(109,76,255,0.18)] opacity-80"
              data-onboarding="pomodoro-entry"
              disabled
              type="button"
            >
              <PlayCircle size={18} />
              {t("buddy.pomodoro.start")}
            </button>
          </div>
        </Card>
      </div>
    );
  }

  if (!quiz) {
    return <Card className="p-6 text-center font-black text-foreground" data-onboarding="quiz-page">{t("quiz.loading")}</Card>;
  }

  const isReadingMode = quiz.mode === "reading";
  const isListeningMode = quiz.mode === "listening";
  const isVocabMode = quiz.mode === "vocabulary" || !quiz.mode;
  const isVocabularyTestPhase = isVocabMode && vocabularyPhase === "test";
  const isBrokenListeningQuiz =
    isListeningMode &&
    (!listeningAudioText.trim() || questions.length === 0 || questions.some((question) => (question.options?.length ?? 0) < 2));
  const activeSpeechKey = activeQuestion ? `quiz-question-${activeQuestion.id}` : "";
  const isActiveSpeechDisabled = !quizSpeech.isSupported || !quizSpeech.isVoiceEnabled || !activeFrontText.trim();
  const quizTimerBadge = quizTimeLeftLabel ? (
    <div className={`inline-flex items-center gap-2 rounded-2xl border px-4 py-3 text-sm font-black ${
      isQuizExpired
        ? "border-rose-300/60 bg-rose-100/70 text-rose-700"
        : "border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-400/20 dark:bg-sky-400/10 dark:text-sky-200"
    }`}>
      <Clock3 size={17} />
      {isQuizExpired ? t("quiz.timer.expired") : t("quiz.timer.remaining", { time: quizTimeLeftLabel })}
    </div>
  ) : null;
  const quizExpiredModal = showQuizExpiredModal ? (
    <div aria-modal="true" className="fixed inset-0 z-[100000] grid place-items-center bg-slate-950/55 px-4 py-6 backdrop-blur-sm" role="dialog">
      <div className="w-full max-w-md rounded-[1.25rem] border border-border bg-card p-6 text-card-foreground shadow-[0_24px_80px_rgba(15,23,42,0.35)]">
        <div className="flex items-start gap-4">
          <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-rose-300/50 bg-rose-100 text-rose-700 dark:border-rose-400/25 dark:bg-rose-400/10 dark:text-rose-200">
            <Clock3 size={22} />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-black uppercase tracking-[0.14em] text-rose-600 dark:text-rose-300">{t("quiz.timeExpiredModal.badge")}</p>
            <h2 className="mt-2 text-2xl font-black leading-tight text-foreground">{t("quiz.timeExpiredModal.title")}</h2>
            <p className="mt-3 text-sm font-semibold leading-6 text-muted-foreground">{t("quiz.timeExpiredModal.description")}</p>
          </div>
        </div>
        <div className="mt-6 flex justify-end">
          <button className="primary-button h-12 px-6 py-0" onClick={handleCloseQuizExpiredModal} type="button">
            {t("quiz.timeExpiredModal.close")}
          </button>
        </div>
      </div>
    </div>
  ) : null;

  if (isBrokenListeningQuiz) {
    return (
      <>
        {quizExpiredModal}
        <Card className="p-6 md:p-8" data-onboarding="quiz-page">
          <span className="soft-chip">{t("quiz.labels.listeningQuiz")}</span>
          <h1 className="mt-3 text-2xl font-black text-foreground">{t("quiz.listening.brokenTitle")}</h1>
          <p className="mt-2 max-w-2xl text-sm font-semibold leading-6 text-muted-foreground">
            {t("quiz.listening.brokenDescription")}
          </p>
          {error ? <p className="mt-5 rounded-xl border border-rose-300/60 bg-rose-100/70 px-4 py-3 text-sm font-bold text-rose-700">{error}</p> : null}
          <div className="mt-6 flex flex-wrap gap-3">
            <button className="primary-button disabled:opacity-55" disabled={isSubmitting} onClick={() => void reloadListeningQuiz()} type="button">
              {isSubmitting ? t("quiz.listening.recreating") : t("quiz.listening.recreate")}
            </button>
            <button
              className="secondary-button"
              onClick={handleBackToQuizLobby}
              type="button"
            >
              {t("quiz.actions.backToLobby")}
            </button>
          </div>
        </Card>
      </>
    );
  }

  if (!activeQuestion) {
    return (
      <>
        {quizExpiredModal}
        <Card className="p-6 text-center font-black text-foreground" data-onboarding="quiz-page">{t("quiz.loading")}</Card>
      </>
    );
  }

  if (isReadingMode || isListeningMode || isVocabularyTestPhase) {
    return (
      <>
      {quizExpiredModal}
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_330px]">
        <Card className="border border-border/70 bg-card/95 p-0" data-onboarding="quiz-page">
          <div className="border-b border-border/60 px-6 py-5 md:px-8">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <span className="inline-flex items-center gap-2 rounded-full border border-border bg-muted/60 px-3 py-1 text-xs font-black uppercase text-muted-foreground">
                  {isListeningMode ? <Headphones size={14} /> : isReadingMode ? <BookOpen size={14} /> : <Layers size={14} />}
                  {isListeningMode ? t("quiz.labels.listeningQuiz") : isReadingMode ? t("quiz.labels.readingQuiz") : t("quiz.vocabulary.testTitle")} · CEFR {quiz.difficulty}
                </span>
                <h1 className="mt-3 text-3xl font-black leading-tight text-foreground">{quiz.title}</h1>
                <p className="mt-1 text-sm font-bold text-muted-foreground">
                  {(selectedTopicDisplay?.name ??
                    quiz.topic ??
                    (isListeningMode
                      ? t("quiz.labels.listeningTopicFallback")
                      : isReadingMode
                        ? t("quiz.labels.readingTopicFallback")
                        : t("quiz.labels.vocabularyTopicFallback"))) +
                    " · " +
                    t("quiz.progress.answered", { answered: answeredCount, total: questions.length })}
                </p>
                {isVocabularyTestPhase ? (
                  <p className="mt-2 max-w-2xl text-sm font-semibold leading-6 text-muted-foreground">
                    {t("quiz.vocabulary.testHint")}
                  </p>
                ) : null}
              </div>
              <div className="flex flex-wrap items-center justify-end gap-3">
                {quizTimerBadge}
                <div className="rounded-2xl border border-primary/10 bg-primary/10 px-4 py-3 text-right text-sm font-black text-primary">
                  <p>+{quiz.rewardXp} XP</p>
                  <p>+{quiz.rewardCoin ?? quiz.rewardCoins ?? 0} {t("common.coins")}</p>
                </div>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2 text-xs font-black uppercase tracking-[0.12em] text-muted-foreground">
                <Layers size={15} />
                {t("quiz.progress.title")}
              </div>
              <div className="min-w-[180px] flex-1">
                <div className="h-2 rounded-full bg-muted">
                  <div className="h-full rounded-full bg-gradient-to-r from-teal-500 to-primary" style={{ width: `${progressPercentage}%` }} />
                </div>
              </div>
              <span className="text-xs font-black tabular-nums text-muted-foreground">{progressPercentage}%</span>
            </div>
          </div>

          {isReadingMode || isListeningMode ? (
          <section className="border-b border-border/60 bg-background/70 px-6 py-6 md:px-8">
            <div className="mx-auto max-w-5xl">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <span className="soft-chip">{isListeningMode ? t("quiz.labels.listeningPassage") : t("quiz.labels.readingPassage")}</span>
                  <h2 className="mt-3 text-2xl font-black leading-tight text-foreground">{quiz.passageTitle}</h2>
                </div>
                <span className="rounded-full bg-muted px-3 py-1 text-xs font-black uppercase tracking-[0.12em] text-muted-foreground">
                  {quiz.cefrLevel ?? quiz.difficulty}
                </span>
              </div>
              {isListeningMode ? (
                <div className="mt-5 rounded-2xl border border-border/70 bg-card/90 p-5 shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary">
                        <Headphones size={22} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-black uppercase tracking-[0.12em] text-muted-foreground">{t("quiz.listening.audioOnly")}</p>
                        <p className="mt-1 text-sm font-semibold text-muted-foreground">
                          {t("quiz.listening.audioHint")}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        className="primary-button h-11 px-4 py-0"
                        disabled={!listeningAudioText.trim()}
                        onClick={handlePlayListeningPassage}
                        type="button"
                      >
                        <Play size={17} />
                        {listeningPlaybackStatus === "paused" ? t("quiz.listening.resume") : t("quiz.listening.listen")}
                      </button>
                      <button
                        className="secondary-button h-11 px-4 py-0"
                        disabled={listeningPlaybackStatus !== "speaking"}
                        onClick={handlePauseListeningPassage}
                        type="button"
                      >
                        <Pause size={17} />
                        {t("quiz.listening.pause")}
                      </button>
                      <button
                        className="secondary-button h-11 px-4 py-0"
                        disabled={listeningPlaybackStatus === "idle"}
                        onClick={handleStopListeningPassage}
                        type="button"
                      >
                        <Square size={15} />
                        {t("quiz.listening.stop")}
                      </button>
                    </div>
                  </div>
                  <div className="mt-5 grid gap-3 md:grid-cols-[minmax(0,1fr)_220px]">
                    <div className="rounded-2xl bg-muted/50 px-4 py-3">
                      <p className="text-xs font-black uppercase tracking-[0.12em] text-muted-foreground">{t("quiz.listening.status")}</p>
                      <p className="mt-1 text-sm font-black text-foreground">
                        {listeningPlaybackStatus === "speaking" ? t("quiz.listening.statusSpeaking") : listeningPlaybackStatus === "paused" ? t("quiz.listening.statusPaused") : t("quiz.listening.statusReady")}
                      </p>
                    </div>
                    <label className="rounded-2xl bg-muted/50 px-4 py-3">
                      <span className="text-xs font-black uppercase tracking-[0.12em] text-muted-foreground">{t("quiz.listening.speed", { speed: listeningRate.toFixed(2) })}</span>
                      <input
                        className="mt-3 w-full accent-primary"
                        max="2.5"
                        min="0.5"
                        onChange={(event) => handleListeningRateChange(Number(event.target.value))}
                        step="0.05"
                        type="range"
                        value={listeningRate}
                      />
                    </label>
                  </div>
                </div>
              ) : (
                <div className="mt-5 whitespace-pre-line rounded-2xl border border-border/70 bg-card/90 px-5 py-4 text-base font-semibold leading-8 text-foreground shadow-sm">
                  {quiz.passageContent}
                </div>
              )}
            </div>
          </section>
          ) : null}

          <section className="px-6 py-6 md:px-8">
            <div className="mx-auto max-w-5xl space-y-4">
              {(quiz.questions ?? []).map((question, index) => {
                const questionText = question.questionText ?? question.question ?? "";
                const selectedOptionId = selectedAnswers[question.id];

                return (
                  <div
                    className={`rounded-2xl border p-5 transition ${
                      activeQuestionIndex === index ? "border-primary/45 bg-primary/5 ring-1 ring-primary/15" : "border-border/75 bg-background/80"
                    }`}
                    key={question.id}
                  >
                    <div className="flex items-start gap-3">
                      <div className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-muted text-sm font-black text-muted-foreground">
                        {index + 1}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start gap-3">
                          <h3 className="min-w-0 flex-1 text-base font-black leading-7 text-foreground">{questionText}</h3>
                        </div>

                        <div className="mt-4 grid gap-2.5">
                          {question.options.map((option) => {
                            const isSelected = selectedOptionId === option.id;
                            return (
                              <button
                                className={`rounded-xl border px-4 py-3 text-left text-sm font-semibold transition ${
                                  isSelected
                                    ? "border-primary bg-primary text-primary-foreground shadow-sm"
                                    : "border-border bg-card/88 text-foreground hover:border-primary/40 hover:bg-muted"
                                }`}
                                key={option.id}
                                onClick={() => {
                                  setActiveQuestionIndex(index);
                                  handleSelectAnswer(question.id, option.id);
                                }}
                                type="button"
                              >
                                {option.text ?? option.optionText}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {error ? <p className="mx-auto mt-5 max-w-5xl rounded-xl border border-rose-300/60 bg-rose-100/70 px-4 py-3 text-sm font-bold text-rose-700">{error}</p> : null}

            <div className="mx-auto mt-6 flex max-w-5xl flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/70 bg-background/80 px-4 py-3 shadow-sm">
              <p className="text-sm font-black text-muted-foreground">
                {t("quiz.progress.answered", { answered: answeredCount, total: questions.length })}
              </p>
              <div className="flex flex-wrap items-center justify-end gap-3">
                {isVocabularyTestPhase ? (
                  <button
                    className="secondary-button h-12 px-5 py-0"
                    onClick={handleBackToVocabularyReview}
                    type="button"
                  >
                    <RotateCcw size={17} />
                    {t("quiz.vocabulary.backToReview")}
                  </button>
                ) : null}
                <button
                  onClick={handleBackToQuizLobby}
                  className="secondary-button h-12 px-5 py-0"
                  type="button"
                >
                  {t("quiz.actions.backToLobby")}
                </button>
                <button
                  className="primary-button h-12 px-6 py-0 disabled:opacity-55"
                  data-onboarding="quiz-action"
                  disabled={!allAnswered || isSubmitting || isQuizExpired}
                  onClick={handleSubmitWithBuddy}
                  type="button"
                >
                  {isSubmitting ? t("quiz.submitting") : t("quiz.submit")}
                  <ArrowRight size={18} />
                </button>
              </div>
            </div>
          </section>
        </Card>
        <aside className="space-y-5 xl:sticky xl:top-4 xl:self-start">
          <QuizPomodoroEntry
            breakDurationSeconds={pomodoroBreakDurationSeconds}
            currentQuestionIndex={activeQuestionIndex}
            hasUsedBreak={hasUsedPomodoroBreak}
            onBreakDurationChange={setPomodoroBreakDurationSeconds}
            onStartBreak={handleStartBreak}
          />
        </aside>
      </div>
      </>
    );
  }

  if (isAutoLearnVocabularyReview) {
    const autoSpeechKey = `auto-vocabulary-${activeQuestion.id}`;
    const autoLearnStatusText = isAutoLearnComplete
      ? t("quiz.vocabulary.autoLearnDone")
      : autoLearnStage === "front"
        ? t("quiz.vocabulary.autoLearnRevealIn")
        : t("quiz.vocabulary.autoLearnNextIn");

    return (
      <>
      {quizExpiredModal}
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_330px]">
        <Card className="overflow-hidden border border-border/70 bg-card/95 p-0 xl:min-h-[calc(100vh-9rem)]" data-onboarding="quiz-page">
          <div className="flex h-full min-h-[560px] flex-col md:min-h-[620px]">
            <div className="border-b border-border/60 px-6 py-5 md:px-8">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <span className="inline-flex items-center gap-2 rounded-full border border-cyan-200 bg-cyan-50 px-3 py-1 text-xs font-black uppercase text-cyan-700 dark:border-cyan-400/25 dark:bg-cyan-400/10 dark:text-cyan-200">
                    <Play size={14} />
                    {t("quiz.vocabulary.autoLearnBadge")} - CEFR {quiz.difficulty}
                  </span>
                  <h1 className="mt-3 text-3xl font-black leading-tight text-foreground">{quiz.title}</h1>
                  <p className="mt-1 text-sm font-bold text-muted-foreground">
                    {(selectedTopicDisplay?.name ?? quiz.topic ?? t("quiz.labels.vocabularyTopicFallback")) +
                      " - " +
                      t("quiz.progress.cardCount", { current: activeQuestionIndex + 1, total: questions.length })}
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-end gap-3">
                  {quizTimerBadge}
                  <div className="rounded-2xl border border-primary/10 bg-primary/10 px-4 py-3 text-right text-sm font-black text-primary">
                    <p>+{quiz.rewardXp} XP</p>
                    <p>+{quiz.rewardCoin ?? quiz.rewardCoins ?? 0} {t("common.coins")}</p>
                  </div>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2 text-xs font-black uppercase tracking-[0.12em] text-muted-foreground">
                  <Layers size={15} />
                  {t("quiz.vocabulary.reviewProgress", { reviewed: reviewedVocabularyCount, total: questions.length })}
                </div>
                <div className="min-w-[180px] flex-1">
                  <div className="h-2 rounded-full bg-muted">
                    <div className="h-full rounded-full bg-gradient-to-r from-teal-500 to-primary" style={{ width: `${progressPercentage}%` }} />
                  </div>
                </div>
                <span className="text-xs font-black tabular-nums text-muted-foreground">{progressPercentage}%</span>
              </div>
            </div>

            <div className="flex flex-1 flex-col justify-center px-0 py-5 sm:px-5 md:px-8">
              <div className="mx-auto w-full max-w-4xl">
                <section className="overflow-hidden rounded-[1.75rem] border border-slate-200 bg-white text-slate-950 shadow-[0_22px_70px_rgba(15,23,42,0.12)] ring-1 ring-slate-900/5 sm:rounded-[2rem] dark:border-slate-800 dark:bg-slate-950 dark:text-white dark:shadow-[0_22px_70px_rgba(15,23,42,0.24)] dark:ring-0">
                  <div className="bg-[linear-gradient(135deg,rgba(255,255,255,0.98),rgba(248,250,252,0.96)_52%,rgba(224,242,254,0.78))] p-6 md:p-8 dark:bg-[linear-gradient(135deg,rgba(15,23,42,0.98),rgba(17,24,39,0.94)_52%,rgba(14,116,144,0.62))]">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <span className="inline-flex rounded-full bg-cyan-50 px-3 py-1 text-xs font-black uppercase text-cyan-700 ring-1 ring-cyan-100 dark:bg-white/10 dark:text-cyan-100 dark:ring-white/15">
                          {autoLearnStage === "front" ? t("quiz.card.front") : t("quiz.card.back")}
                        </span>
                        <p className="mt-3 text-sm font-black text-slate-600 dark:text-slate-300">
                          {autoLearnStage === "front" ? t("quiz.vocabulary.autoLearnFrontHint") : t("quiz.vocabulary.autoLearnBackHint")}
                        </p>
                      </div>
                      <span onClick={(event) => event.stopPropagation()}>
                        <QuizSpeechButton
                          disabled={isActiveSpeechDisabled}
                          isSpeaking={quizSpeech.speakingKey === autoSpeechKey}
                          onClick={() => quizSpeech.speakQuestion({ key: autoSpeechKey, text: activeFrontText })}
                          title={getQuizVoiceTitle(activeFrontText)}
                        />
                      </span>
                    </div>

                    <div className="flex min-h-[350px] flex-col items-center justify-center text-center sm:min-h-[360px]">
                      <p className="text-xs font-black uppercase tracking-[0.18em] text-slate-500 dark:text-slate-300">
                        {t("quiz.card.index", { index: activeQuestionIndex + 1 })}
                      </p>
                      <h2 className="mt-5 max-w-4xl break-words text-4xl font-black leading-tight text-slate-950 sm:text-5xl md:text-6xl dark:text-white">
                        {activeFrontText}
                      </h2>
                      {activeQuestion.pronunciation ? (
                        <p className="mt-3 text-lg font-black text-slate-500 dark:text-slate-400">
                          {activeQuestion.pronunciation}
                        </p>
                      ) : null}

                      <div className={`mt-8 w-full max-w-2xl rounded-2xl border px-5 py-5 transition ${
                        autoLearnStage === "back"
                          ? "border-cyan-200 bg-cyan-50/80 shadow-inner dark:border-cyan-300/40 dark:bg-cyan-400/10 dark:shadow-none"
                          : "border-slate-200 bg-slate-50/80 dark:border-white/10 dark:bg-white/5"
                      }`}>
                        {autoLearnStage === "back" ? (
                          <>
                            {activeQuestion.partOfSpeech ? (
                              <p className="mb-3 inline-flex rounded-full bg-cyan-100 px-3 py-1 text-xs font-black uppercase text-cyan-800 ring-1 ring-cyan-200 dark:bg-white/10 dark:text-slate-200 dark:ring-white/10">
                                {activeQuestion.partOfSpeech}
                              </p>
                            ) : null}
                            <p className="break-words text-3xl font-black leading-tight text-cyan-700 sm:text-4xl dark:text-cyan-200">
                              {activeBackText}
                            </p>
                          </>
                        ) : (
                          <p className="text-3xl font-black tracking-[0.18em] text-slate-400 sm:text-4xl">
                            -- -- --
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="rounded-2xl border border-slate-200 bg-white/85 p-4 shadow-sm dark:border-white/10 dark:bg-white/5 dark:shadow-none">
                      <div className="flex items-center justify-between gap-3">
                        <p className="text-xs font-black uppercase tracking-[0.16em] text-slate-600 dark:text-slate-300">
                          {autoLearnStatusText}
                        </p>
                        <p className="text-sm font-black uppercase tracking-[0.16em] text-slate-950 dark:text-white">
                          TIME {isAutoLearnComplete ? 0 : autoLearnCountdown}
                        </p>
                      </div>
                      <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                        <div className="h-full rounded-full bg-gradient-to-r from-amber-300 via-cyan-300 to-teal-300 transition-[width] duration-100" style={{ width: `${autoLearnProgressPercentage}%` }} />
                      </div>
                    </div>
                  </div>
                </section>

                <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                  <button
                    aria-label={t("quiz.actions.previousQuestion")}
                    className="grid h-11 w-12 place-items-center rounded-full bg-muted/70 text-muted-foreground shadow-sm transition hover:-translate-x-0.5 hover:bg-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:translate-x-0"
                    disabled={activeQuestionIndex === 0}
                    onClick={() => {
                      setAutoLearnStage("front");
                      setAutoLearnRemainingMs(AUTO_LEARN_REVEAL_DELAY_MS);
                      setIsAutoLearnPaused(false);
                      goToQuestion(activeQuestionIndex - 1);
                    }}
                    type="button"
                  >
                    <ChevronLeft size={20} strokeWidth={2.2} />
                  </button>
                  <div className="rounded-full bg-background px-3 py-2 text-center text-xs font-black tabular-nums text-slate-500 shadow-sm ring-1 ring-border/70">
                    {activeQuestionIndex + 1} / {questions.length}
                  </div>
                  {isAutoLearnComplete ? (
                    <button
                      aria-label={t("quiz.vocabulary.autoLearnReviewFromStart")}
                      className="secondary-button h-11 px-4 py-0"
                      onClick={handleRestartAutoLearn}
                      type="button"
                    >
                      <RotateCcw size={17} />
                      {t("quiz.vocabulary.autoLearnReviewFromStart")}
                    </button>
                  ) : (
                    <button
                      aria-label={t("quiz.actions.nextQuestion")}
                      className="grid h-11 w-12 place-items-center rounded-full bg-muted/70 text-slate-600 shadow-sm transition hover:translate-x-0.5 hover:bg-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:translate-x-0"
                      disabled={activeQuestionIndex >= questions.length - 1}
                      onClick={() => {
                        setAutoLearnStage("front");
                        setAutoLearnRemainingMs(AUTO_LEARN_REVEAL_DELAY_MS);
                        setIsAutoLearnPaused(false);
                        goToQuestion(activeQuestionIndex + 1);
                      }}
                      type="button"
                    >
                      <ChevronRight size={20} strokeWidth={2.2} />
                    </button>
                  )}
                  {!isAutoLearnComplete ? (
                    <button
                      className="secondary-button h-11 px-5 py-0"
                      onClick={() => setIsAutoLearnPaused((current) => !current)}
                      type="button"
                    >
                      {isAutoLearnPaused ? <Play size={17} /> : <Pause size={17} />}
                      {isAutoLearnPaused ? t("quiz.vocabulary.autoLearnResume") : t("quiz.vocabulary.autoLearnPause")}
                    </button>
                  ) : null}
                </div>

                {error ? <p className="mt-5 rounded-xl border border-rose-300/60 bg-rose-100/70 px-4 py-3 text-sm font-bold text-rose-700">{error}</p> : null}

                <div className="mt-6 flex flex-col-reverse gap-3 border-t border-border/60 pt-5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
                  <p className="text-sm font-black text-muted-foreground">
                    {t("quiz.vocabulary.reviewProgress", { reviewed: reviewedVocabularyCount, total: questions.length })}
                  </p>
                  <div className="flex flex-col-reverse gap-3 sm:flex-row sm:flex-wrap sm:justify-end">
                    <button
                      onClick={handleBackToQuizLobby}
                      className="secondary-button"
                      type="button"
                    >
                      {t("quiz.actions.backToLobby")}
                    </button>
                    <button
                      className="primary-button disabled:opacity-55"
                      data-onboarding="quiz-action"
                      disabled={questions.some((question) => (question.options?.length ?? 0) < 2) || isSubmitting || isQuizExpired}
                      onClick={handleStartVocabularyTest}
                      type="button"
                    >
                      {t("quiz.vocabulary.startTest")}
                      <ArrowRight size={18} />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </Card>

        <aside className="space-y-5 xl:sticky xl:top-4 xl:self-start">
          <QuizPomodoroEntry
            breakDurationSeconds={pomodoroBreakDurationSeconds}
            currentQuestionIndex={activeQuestionIndex}
            hasUsedBreak={hasUsedPomodoroBreak}
            onBreakDurationChange={setPomodoroBreakDurationSeconds}
            onStartBreak={handleStartBreak}
          />
          <Card className="p-6">
            <QuizVoiceSettings
              isSupported={quizSpeech.isSupported}
              settings={quizSpeech.settings}
              updateSettings={quizSpeech.updateSettings}
            />
          </Card>
        </aside>
      </div>
      </>
    );
  }

  return (
    <>
    {quizExpiredModal}
    <div className={`grid gap-5 ${isReadingMode ? "xl:grid-cols-[minmax(0,1fr)_430px]" : "xl:grid-cols-[minmax(0,1fr)_330px]"}`}>
      <Card className="overflow-hidden border border-border/70 bg-card/95 p-0 xl:min-h-[calc(100vh-9rem)]" data-onboarding="quiz-page">
        <div className="flex h-full min-h-[560px] flex-col md:min-h-[620px]">
          <div className="border-b border-border/60 px-6 py-5 md:px-8">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <span className="inline-flex items-center gap-2 rounded-full border border-border bg-muted/60 px-3 py-1 text-xs font-black uppercase text-muted-foreground">
                  <BookOpen size={14} />
                  {isReadingMode ? t("quiz.labels.readingCards") : isListeningMode ? t("quiz.labels.listeningCards") : t("quiz.labels.vocabularyCards")} · CEFR {quiz.difficulty}
                </span>
                <h1 className="mt-3 text-3xl font-black leading-tight text-foreground">{quiz.title}</h1>
                <p className="mt-1 text-sm font-bold text-muted-foreground">
                  {(selectedTopicDisplay?.name ?? quiz.topic ?? t("quiz.labels.vocabularyTopicFallback")) +
                    " · " +
                    t("quiz.progress.cardCount", { current: activeQuestionIndex + 1, total: questions.length })}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-end gap-3">
                {quizTimerBadge}
                <div className="rounded-2xl border border-primary/10 bg-primary/10 px-4 py-3 text-right text-sm font-black text-primary">
                  <p>+{quiz.rewardXp} XP</p>
                  <p>+{quiz.rewardCoin ?? quiz.rewardCoins ?? 0} {t("common.coins")}</p>
                </div>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2 text-xs font-black uppercase tracking-[0.12em] text-muted-foreground">
                <Layers size={15} />
                {t("quiz.vocabulary.reviewProgress", { reviewed: reviewedVocabularyCount, total: questions.length })}
              </div>
              <div className="min-w-[180px] flex-1">
                <div className="h-2 rounded-full bg-muted">
                  <div className="h-full rounded-full bg-gradient-to-r from-teal-500 to-primary" style={{ width: `${progressPercentage}%` }} />
                </div>
              </div>
              <span className="text-xs font-black tabular-nums text-muted-foreground">{progressPercentage}%</span>
            </div>
          </div>

          <div className="flex flex-1 flex-col justify-center px-0 py-5 sm:px-5 md:px-8">
          <div className="mx-auto w-full max-w-4xl [perspective:1400px]">
            <div
              className="relative min-h-[390px] transition-transform duration-500 [transform-style:preserve-3d] sm:min-h-[420px]"
              style={{ transform: isCardFlipped ? "rotateY(180deg)" : "rotateY(0deg)" }}
            >
              <section
                className="absolute inset-0 flex cursor-pointer flex-col rounded-[1.75rem] border border-slate-200 bg-white p-6 text-slate-950 shadow-[0_22px_70px_rgba(15,23,42,0.16)] ring-1 ring-slate-900/5 transition hover:border-primary/30 [backface-visibility:hidden] sm:rounded-[2rem] md:p-8 dark:border-border/80 dark:bg-card dark:text-foreground"
                onClick={handleFlipCard}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    handleFlipCard();
                  }
                }}
                role="button"
                tabIndex={0}
              >
                <div>
                  <div className="flex items-start justify-between gap-4">
                    <span className="inline-flex rounded-full bg-slate-100 px-3 py-1 text-xs font-black uppercase text-slate-700 ring-1 ring-slate-200 dark:bg-muted dark:text-muted-foreground dark:ring-border">{t("quiz.card.front")}</span>
                    <span onClick={(event) => event.stopPropagation()}>
                      <QuizSpeechButton
                        disabled={isActiveSpeechDisabled}
                        isSpeaking={quizSpeech.speakingKey === activeSpeechKey}
                        onClick={() => {
                          triggerBuddyAction("thinking");
                          quizSpeech.speakQuestion({ key: activeSpeechKey, text: activeFrontText });
                        }}
                        title={getQuizVoiceTitle(activeFrontText)}
                      />
                    </span>
                  </div>
                  <div className="flex min-h-[300px] flex-col items-center justify-center text-center sm:min-h-[285px]">
                    <p className="text-xs font-black uppercase tracking-[0.18em] text-slate-600 dark:text-muted-foreground">
                      {t("quiz.card.index", { index: activeQuestionIndex + 1 })}
                    </p>
                    <h2 className={`mt-5 max-w-4xl break-words font-black leading-tight text-slate-950 dark:text-foreground ${isReadingMode ? "text-xl sm:text-2xl md:text-3xl" : "text-4xl sm:text-5xl md:text-6xl"}`}>
                      {activeFrontText}
                    </h2>
                    <p className="mt-6 max-w-2xl text-sm font-extrabold leading-6 text-slate-700 dark:text-muted-foreground">
                      {isReadingMode ? t("quiz.card.readingHint") : t("quiz.card.vocabHint")}
                    </p>
                  </div>
                </div>

                <div className="hidden">
                  <button className="secondary-button" onClick={() => goToQuestion(activeQuestionIndex - 1)} disabled={activeQuestionIndex === 0} type="button">
                    <ChevronLeft size={18} />
                    {t("quiz.actions.previousQuestion")}
                  </button>
                  <button className="primary-button px-7" onClick={handleFlipCard} type="button">
                    <RotateCcw size={18} />
                    {t("quiz.actions.flipCard")}
                  </button>
                  <button className="secondary-button" onClick={() => goToQuestion(activeQuestionIndex + 1)} disabled={activeQuestionIndex >= questions.length - 1} type="button">
                    {t("quiz.actions.nextQuestion")}
                    <ChevronRight size={18} />
                  </button>
                </div>
              </section>

              <section
                className="absolute inset-0 flex cursor-pointer flex-col rounded-[1.75rem] border border-primary/25 bg-white p-6 text-slate-950 shadow-[0_22px_70px_rgba(15,23,42,0.16)] ring-1 ring-primary/10 transition hover:border-primary/35 [backface-visibility:hidden] [transform:rotateY(180deg)] sm:rounded-[2rem] md:p-8 dark:bg-card dark:text-foreground"
                onClick={handleFlipCard}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    handleFlipCard();
                  }
                }}
                role="button"
                tabIndex={0}
              >
                <div>
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <span className="inline-flex rounded-full bg-primary/10 px-3 py-1 text-xs font-black uppercase text-primary">{t("quiz.card.back")}</span>
                      <p className="mt-3 text-sm font-black text-slate-700 dark:text-muted-foreground">{isActiveVocabularyCard ? t("quiz.card.vietnameseMeaning") : t("quiz.card.chooseCorrectAnswer")}</p>
                    </div>
                    {activeSelectedOptionId ? (
                      <span className="inline-flex items-center gap-2 rounded-full bg-emerald-100 px-3 py-2 text-xs font-black text-emerald-700">
                        <BadgeCheck size={15} />
                        {t("quiz.card.selected")}
                      </span>
                    ) : null}
                  </div>

                  {isActiveVocabularyCard ? (
                    <div className="flex min-h-[300px] flex-col items-center justify-center text-center sm:min-h-[280px]">
                      {activeQuestion.partOfSpeech ? (
                        <p className="rounded-full bg-slate-100 px-3 py-1 text-sm font-black text-slate-700 ring-1 ring-slate-200 dark:bg-muted dark:text-muted-foreground dark:ring-border">{activeQuestion.partOfSpeech}</p>
                      ) : null}
                      <h2 className="mt-5 max-w-3xl break-words text-4xl font-black leading-tight text-slate-950 sm:text-5xl md:text-6xl dark:text-foreground">
                        {activeBackText}
                      </h2>
                    </div>
                  ) : (
                    <div className="mt-7 grid gap-3">
                      {activeQuestion.options.map((option) => {
                        const isSelected = activeSelectedOptionId === option.id;
                        return (
                          <button
                            className={`rounded-2xl border px-5 py-4 text-left text-sm font-black transition ${
                              isSelected
                                ? "border-primary bg-primary text-primary-foreground shadow-lift"
                                : "border-border bg-background/70 text-foreground hover:border-primary/40 hover:bg-muted"
                            }`}
                            key={option.id}
                            onClick={(event) => {
                              event.stopPropagation();
                              handleSelectAnswer(activeQuestion.id, option.id);
                            }}
                            type="button"
                          >
                            {option.text ?? option.optionText}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="hidden">
                  <button className="secondary-button" onClick={handleFlipCard} type="button">
                    <RotateCcw size={18} />
                    {t("quiz.actions.reviewQuestion")}
                  </button>
                  <div className="flex flex-wrap justify-end gap-3">
                    <button className="secondary-button" onClick={() => goToQuestion(activeQuestionIndex - 1)} disabled={activeQuestionIndex === 0} type="button">
                      <ChevronLeft size={18} />
                      {t("quiz.actions.previous")}
                    </button>
                    <button className="primary-button" onClick={() => goToQuestion(activeQuestionIndex + 1)} disabled={activeQuestionIndex >= questions.length - 1} type="button">
                      {t("quiz.actions.next")}
                      <ChevronRight size={18} />
                    </button>
                  </div>
                </div>
              </section>
            </div>
          </div>

          <div className={`mt-6 flex items-center justify-center ${isVocabMode ? "gap-1.5 sm:gap-2" : "gap-3 sm:gap-5"}`}>
            <button
              aria-label={t("quiz.actions.previousQuestion")}
              className={`grid place-items-center rounded-full bg-muted/70 text-muted-foreground shadow-sm transition hover:-translate-x-0.5 hover:bg-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:translate-x-0 ${
                isVocabMode ? "h-6 w-8 sm:h-7 sm:w-11" : "h-12 w-16 sm:h-14 sm:w-24"
              }`}
              disabled={activeQuestionIndex === 0}
              onClick={() => goToQuestion(activeQuestionIndex - 1)}
              type="button"
            >
              <ChevronLeft size={isVocabMode ? 14 : 28} strokeWidth={2.2} />
            </button>
            <div
              className={`rounded-full bg-background text-center font-black tabular-nums text-slate-500 shadow-sm ring-1 ring-border/70 ${
                isVocabMode ? "min-w-[40px] px-1.5 py-1 text-[10px] sm:min-w-[46px] sm:text-xs" : "min-w-[76px] px-3 py-3 text-lg sm:min-w-[88px] sm:text-2xl"
              }`}
            >
              {activeQuestionIndex + 1} / {questions.length}
            </div>
            <button
              aria-label={t("quiz.actions.nextQuestion")}
              className={`grid place-items-center rounded-full bg-muted/70 text-slate-600 shadow-sm transition hover:translate-x-0.5 hover:bg-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:translate-x-0 ${
                isVocabMode ? "h-6 w-8 sm:h-7 sm:w-11" : "h-12 w-16 sm:h-14 sm:w-24"
              }`}
              disabled={activeQuestionIndex >= questions.length - 1}
              onClick={() => goToQuestion(activeQuestionIndex + 1)}
              type="button"
            >
              <ChevronRight size={isVocabMode ? 14 : 28} strokeWidth={2.2} />
            </button>
          </div>

          {error ? <p className="mt-5 rounded-xl border border-rose-300/60 bg-rose-100/70 px-4 py-3 text-sm font-bold text-rose-700">{error}</p> : null}

          <div className="mt-6 flex flex-col-reverse gap-3 border-t border-border/60 pt-5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <p className="text-sm font-black text-muted-foreground">
              {t("quiz.vocabulary.reviewProgress", { reviewed: reviewedVocabularyCount, total: questions.length })}
            </p>
            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:flex-wrap sm:justify-end">
            <button
              onClick={handleBackToQuizLobby}
              className="secondary-button"
              type="button"
            >
              {t("quiz.actions.backToLobby")}
            </button>
            <button
              className="primary-button disabled:opacity-55"
              data-onboarding="quiz-action"
              disabled={questions.some((question) => (question.options?.length ?? 0) < 2) || isSubmitting || isQuizExpired}
              onClick={handleStartVocabularyTest}
              type="button"
            >
              {t("quiz.vocabulary.startTest")}
              <ArrowRight size={18} />
            </button>
            </div>
          </div>
        </div>
        </div>
      </Card>

      <aside className="space-y-5 xl:sticky xl:top-4 xl:self-start">
        <QuizPomodoroEntry
          breakDurationSeconds={pomodoroBreakDurationSeconds}
          currentQuestionIndex={activeQuestionIndex}
          hasUsedBreak={hasUsedPomodoroBreak}
          onBreakDurationChange={setPomodoroBreakDurationSeconds}
          onStartBreak={handleStartBreak}
        />
        {isReadingMode && quiz.passageContent ? (
          <Card className="max-h-[calc(100vh-8rem)] overflow-hidden p-0">
            <div className="border-b border-border/60 p-5">
              <span className="soft-chip">{t("quiz.labels.readingPassage")}</span>
              <h2 className="mt-3 text-xl font-black leading-tight text-foreground">{quiz.passageTitle}</h2>
              <p className="mt-1 text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">
                CEFR {quiz.difficulty} - {quiz.topic}
              </p>
            </div>
            <div className="max-h-[calc(100vh-18rem)] overflow-y-auto whitespace-pre-line p-5 text-sm font-semibold leading-7 text-muted-foreground">
              {quiz.passageContent}
            </div>
          </Card>
        ) : null}
        {!isVocabMode ? (
          <Card className="p-6">
            <QuizVoiceSettings
              isSupported={quizSpeech.isSupported}
              settings={quizSpeech.settings}
              updateSettings={quizSpeech.updateSettings}
            />
          </Card>
        ) : null}
      </aside>
    </div>
    </>
  );

  /*
  return (
    <div className={`grid gap-6 ${isReadingMode ? "xl:grid-cols-[1.2fr_1fr_330px]" : "xl:grid-cols-[1fr_330px]"}`}>
      {isReadingMode && quiz.passageContent && (
        <Card className="p-6 md:p-8 overflow-y-auto max-h-[75vh] border border-border/80 flex flex-col">
          <span className="soft-chip self-start mb-4">BÀI ĐỌC HIỂU (READING)</span>
          <h2 className="text-2xl font-black text-foreground mb-4 leading-tight">{quiz.passageTitle}</h2>
          <div className="prose dark:prose-invert max-w-none text-base leading-relaxed text-muted-foreground font-medium space-y-4 whitespace-pre-line overflow-y-auto pr-2">
            {quiz.passageContent}
          </div>
        </Card>
      )}

      <Card className="p-6 md:p-8 flex flex-col justify-between" data-onboarding="quiz-page">
        <div>
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border/60 pb-5">
            <div>
              <span className="soft-chip uppercase">
                {isReadingMode ? "Kỹ năng Đọc" : isListeningMode ? "Kỹ năng Nghe" : "Từ vựng"} - CEFR {quiz.difficulty}
              </span>
              <h1 className="mt-3 text-2xl font-black text-foreground">{quiz.title}</h1>
              <p className="mt-1 text-muted-foreground text-sm">{t("quiz.topic")}: {quiz.topic}</p>
            </div>
            <div className="primary-soft rounded-2xl px-4 py-3 text-right text-sm font-bold text-brand-700 dark:text-violet-200">
              <p>+{quiz.rewardXp} XP</p>
              <p>+{quiz.rewardCoin ?? quiz.rewardCoins ?? 0} {t("common.coins")}</p>
            </div>
          </div>

          <div className="mt-6 space-y-5 overflow-y-auto max-h-[50vh] pr-2">
            {(quiz.questions ?? []).map((question, index) => {
              const questionText = question.questionText ?? question.question ?? "";
              const speechKey = `quiz-question-${question.id}`;
              const isSpeechDisabled = !quizSpeech.isSupported || !quizSpeech.isVoiceEnabled || !questionText.trim();
              const hasAnswered = Boolean(selectedAnswers[question.id]);

              return (
                <div
                  className={`soft-panel rounded-[1.5rem] p-5 transition ${
                    activeQuestionIndex === index ? "ring-2 ring-primary/35" : ""
                  }`}
                  key={question.id}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start gap-3">
                        {isListeningMode && !hasAnswered ? (
                          <div className="flex items-center gap-2 py-2 px-4 bg-amber-500/10 border border-dashed border-amber-500/30 rounded-xl">
                            <span className="animate-pulse text-amber-600 dark:text-amber-400 text-sm font-black flex items-center gap-1.5">
                              <Headphones size={15} />
                              Hãy click nút loa để nghe câu hỏi!
                            </span>
                          </div>
                        ) : (
                          <h2 className="min-w-0 flex-1 text-base font-black text-foreground leading-relaxed">
                            {t("quiz.question", { index: index + 1, text: questionText })}
                          </h2>
                        )}
                        <QuizSpeechButton
                          disabled={isSpeechDisabled}
                          isSpeaking={quizSpeech.speakingKey === speechKey}
                          onClick={() => {
                            setActiveQuestionIndex(index);
                            quizSpeech.speakQuestion({ key: speechKey, text: questionText });
                          }}
                          title={getQuizVoiceTitle(questionText)}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 grid gap-2.5">
                    {question.options.map((option) => {
                      const isSelected = selectedAnswers[question.id] === option.id;
                      return (
                        <button
                          className={`rounded-xl border px-4 py-3 text-left text-sm font-semibold transition ${
                            isSelected
                              ? "border-primary bg-primary text-primary-foreground shadow-sm"
                              : "border-border bg-card/88 text-foreground hover:border-primary/40 hover:bg-muted hover:text-foreground"
                          }`}
                          key={option.id}
                          onClick={() => {
                            setActiveQuestionIndex(index);
                            handleSelectAnswer(question.id, option.id);
                          }}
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
          </div>
        </div>

        <div>
          {error ? <p className="mt-5 rounded-xl border border-rose-300/60 bg-rose-100/70 px-4 py-3 text-sm font-bold text-rose-700">{error}</p> : null}

          <div className="mt-6 flex flex-wrap justify-end gap-3 border-t border-border/60 pt-4">
            <button
              onClick={() => {
                setShowLobby(true);
                setQuiz(null);
                clearActiveQuizPomodoroSession(quizSessionUserKey);
              }}
              className="secondary-button"
              type="button"
            >
              Về sảnh
            </button>
            <button
              className="primary-button disabled:opacity-55"
              data-onboarding="quiz-action"
              disabled={!allAnswered || isSubmitting}
              onClick={() => void handleSubmit()}
              type="button"
            >
              {isSubmitting ? t("quiz.submitting") : t("quiz.submit")}
              <ArrowRight size={18} />
            </button>
          </div>
        </div>
      </Card>

      <aside className="space-y-6">
        <Card className="p-0 overflow-hidden relative h-[320px] rounded-3xl border border-border shadow-md">
          <BuddyScene
            actionNonce={buddyActionNonce}
            buddy={activeBuddy}
            className="h-full w-full"
            currentAction={buddyAction}
            equippedModel={carlottaModel}
            modelId="carlotta-vrm"
            onActionFinished={handleBuddyActionFinished}
            onReady={() => {}}
            onStateChange={() => {}}
            vrmUrl="/vrm-models/Carlotta.vrm"
          />
          <div className="absolute bottom-4 left-0 right-0 text-center pointer-events-none">
            <h2 className="text-lg font-black text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">Carlotta</h2>
            <p className="text-xs text-violet-200 drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)] font-semibold">Đồng hành ôn luyện 3D</p>
          </div>
        </Card>

        <Card className="p-6">
          <QuizVoiceSettings
            isSupported={quizSpeech.isSupported}
            settings={quizSpeech.settings}
            updateSettings={quizSpeech.updateSettings}
          />
        </Card>

        <QuizPomodoroEntry
          breakDurationSeconds={pomodoroBreakDurationSeconds}
          currentQuestionIndex={activeQuestionIndex}
          hasUsedBreak={hasUsedPomodoroBreak}
          onBreakDurationChange={setPomodoroBreakDurationSeconds}
          onStartBreak={handleStartBreak}
        />

        <Card className="p-6">
          <div className="flex items-center gap-3">
            <Sparkles className="text-brand-700" size={22} />
            <h3 className="text-lg font-black text-foreground">{t("quiz.goalsTitle")}</h3>
          </div>
          <div className="mt-4 space-y-3">
            {[t("quiz.goals.complete"), t("quiz.goals.accuracy"), t("quiz.goals.reward")].map((item) => (
              <div className="soft-tile flex gap-3 rounded-2xl p-3 text-sm font-semibold text-foreground" key={item}>
                <CheckCircle2 className="mt-0.5 shrink-0 text-emerald-500" size={16} />
                {item}
              </div>
            ))}
          </div>
        </Card>
      </aside>
    </div>
  );
  */
}

