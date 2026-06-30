export type DailyCheckInStatus = {
  alreadyCheckedInToday: boolean;
  awarded: boolean;
  checkedInDate: string;
  reward: number;
  streakCount: number;
  streakFreezeUsed?: boolean;
  remainingFreezes?: number;
  streakGoal?: number;
  goalReached?: boolean;
  shouldNotify?: boolean;
};

export type ApiUser = {
  id: string | number | null;
  email: string;
  role: "student" | "teacher" | "admin" | "guest";
  name?: string;
  displayName?: string;
  display_name?: string;
  avatar?: string;
  avatarUrl?: string;
  avatar_url?: string;
  canChangeDisplayName?: boolean;
  displayNameChangedAt?: string | null;
  display_name_changed_at?: string | null;
  nextDisplayNameChangeAt?: string | null;
  next_display_name_change_at?: string | null;
  displayNameCooldownDaysRemaining?: number;
  display_name_cooldown_days_remaining?: number;
  displayNameCooldownRemaining?: number;
  display_name_cooldown_remaining?: number;
  level?: number;
  xp?: number;
  nextLevelXp?: number;
  totalXp?: number;
  streak?: number;
  streakGoal?: number;
  streakFreezes?: number;
  streakFreezePurchaseCount?: number;
  streakFreezeNextCost?: number;
  streakFreezeAutoApply?: boolean;
  streakGoalReached?: boolean;
  coins?: number;
  studyTime?: string;
  quizCompleted?: number;
  accuracy?: number;
  dailyCheckIn?: DailyCheckInStatus;
};

export type Mission = {
  id: string;
  type: "daily" | "weekly" | "achievement";
  title: string;
  titleKey?: string;
  titleParams?: Record<string, string | number | boolean> | null;
  description: string;
  descriptionKey?: string;
  descriptionParams?: Record<string, string | number | boolean> | null;
  progress: number;
  target: number;
  reward: string;
  completed: boolean;
  isClaimed?: boolean;
  rewardXp?: number;
  rewardCoins?: number;
  generatedBy?: string | null;
  generatedReason?: string;
  refreshCost?: number;
  refreshIndex?: number;
  questScope?: "daily" | "weekly" | "achievement" | string;
  periodKey?: string | null;
  difficulty?: "easy" | "medium" | "stretch" | string | null;
  buddyReward?: string | null;
  aiGenerated?: boolean;
};

export type QuestRefreshStatus = {
  questScope: "daily" | "weekly";
  periodKey: string;
  refreshCount: number;
  nextRefreshIndex: number;
  nextCost: number | null;
  canRefresh: boolean;
  hasIncomplete: boolean;
  remainingRefreshes: number;
  remainingPaidRefreshes: number;
};

export type QuestRefreshResponse = {
  questScope: "daily" | "weekly";
  periodKey: string;
  refreshIndex: number;
  refreshCost: number;
  missions: Mission[];
  status: QuestRefreshStatus;
  generatedBy: string;
};

export type Buddy = {
  id: "miu" | "lumi" | "owly" | "nova" | "ivy" | "tree" | string;
  name: string;
  role: string;
  type: string;
  emoji: string;
  gradient: string;
  description: string;
  personality: string;
  fallbackImage?: string;
  avatar_url?: string;
  accent: "cyan" | "violet" | "amber" | "indigo" | "rose" | "emerald";
  mood: "idle" | "happy" | "thinking" | "focus" | "levelUp" | "calm";
  level: number;
  xp: number;
  nextLevelXp: number;
  energy: number;
  focus: number;
  motivation: number;
  quote: string;
  skills: string[];
  tags: string[];
  totalXp?: number;
};

export type BuddyStatsResponse = {
  activeBuddy: Buddy;
  gamification: {
    levels: { baseXp: number; perLevelStep: number; formula: string };
    streaks: { sameDay: string; nextDay: string; missedDay: string };
    miniQuizRewards: Record<string, { joy: number; energy: number; focus: number }>;
  };
  userStats: Pick<ApiUser, "level" | "xp" | "nextLevelXp" | "totalXp" | "streak" | "coins">;
};

export type BuddyRewardResponse = BuddyStatsResponse & {
  buddyProgress: { level: number; totalXp: number };
  buddyStats: { joy: number; energy: number; focus: number; mood: string };
  reward: { joy: number; energy: number; focus: number; buddyXp: number; message: string; source: string };
};

export type DashboardData = {
  user: ApiUser;
  statsCards: Array<{ label: string; value: string; tone: "violet" | "blue" | "orange" | "green"; icon?: string }>;
  dailyQuests: Mission[];
  progressSummary: ProgressSummary;
  currentBuddy: Buddy;
  aiSuggestion: { title: string; text: string };
};

export type AdaptiveQuizPath = {
  enabled: boolean;
  source?: string;
  mode?: string;
  selectedMode?: string;
  topicId?: string | null;
  selectedTopicName?: string | null;
  passageId?: string | null;
  passageTitle?: string | null;
  reason?: string | null;
  nodeTitle?: string | null;
  baseCefr?: string;
  probeCefr?: string | null;
  probeRatio?: number;
  strongStreak?: number;
  weakStreak?: number;
  totalAutoQuizzes?: number;
  lastAccuracy?: number | null;
  lastProbeAccuracy?: number | null;
  action?: string;
  message?: string;
  result?: {
    accuracy: number;
    correct: number;
    total: number;
    probeAccuracy?: number | null;
    probeCorrect?: number;
    probeTotal?: number;
  };
  nextQuiz?: {
    count: number;
    distribution: Record<string, number>;
    summary: string;
  };
  pathMap?: {
    chapter: number;
    gate: number;
    gateCount: number;
    progressPercent: number;
    title?: string;
    nodes: Array<{
      id: string;
      label?: string;
      status: "completed" | "active" | "locked" | string;
      mode: string;
      topicName?: string | null;
    }>;
  };
};

export type QuizOption = { id: string; text: string; optionText?: string; isCorrect?: boolean };
export type QuizQuestion = {
  id: string;
  dictionaryWordId?: string;
  type?: string;
  skill?: string;
  cefrLevel?: string;
  question: string;
  questionText?: string;
  frontText?: string;
  backText?: string;
  partOfSpeech?: string;
  pronunciation?: string;
  example?: string;
  explanation?: string;
  options: QuizOption[];
};
export type Quiz = {
  id: string;
  quizId?: string;
  title: string;
  description?: string;
  difficulty?: string;
  topic?: string;
  rewardXp?: number | null;
  rewardCoin?: number | null;
  rewardCoins?: number | null;
  submissionToken?: string;
  expiresAt?: string;
  totalQuestions?: number;
  questions?: QuizQuestion[];
  mode?: string;
  cefrLevel?: string;
  adaptivePath?: AdaptiveQuizPath | null;
  passageTitle?: string | null;
  passageContent?: string | null;
  passageAudioText?: string | null;
};


export type QuizAttempt = {
  id: string;
  attemptId: string;
  userId?: string;
  quizId: string;
  totalQuestions: number;
  correctAnswers: number;
  earnedXp: number;
  earnedCoins: number;
  percentage: number;
  answers: Array<{
    questionId: string;
    questionText: string;
    selectedOptionId: string;
    selectedOptionText: string;
    selectedAnswer?: string;
    correctOptionId: string;
    correctOptionText: string;
    correctAnswer?: string;
    isCorrect: boolean;
    explanation?: string;
    cefrLevel?: string | null;
  }>;
  adaptivePath?: AdaptiveQuizPath | null;
  levelUp?: {
    level: number;
    nextLevelXp: number;
    xp: number;
  } | null;
  userStats?: Pick<ApiUser, "coins" | "level" | "nextLevelXp" | "streak" | "studyTime" | "totalXp" | "xp" | "quizCompleted" | "accuracy">;
};

export type ProgressSummary = {
  level: number;
  xp: number;
  coins: number;
  streak: number;
  totalQuizzes: number;
  quizCompleted: number;
  accuracy: number;
  studyTime: string;
  weeklyActivity: number[];
  xp7Days: number[];
  xp7DayLabels?: string[];
  topicProgress: Array<{ topic: string; score: number }>;
  strongTopics: string[];
  weakTopics: string[];
  aiRoadmap: string[];
};

export type Achievement = {
  id: string;
  name: string;
  title?: string;
  titleKey?: string;
  description: string;
  descriptionKey?: string;
  icon?: string;
  type: "badge" | "item" | "theme";
  rewardXp?: number;
  rewardCoins?: number;
  progress?: number;
  target?: number;
  unlocked: boolean;
  isClaimed?: boolean;
  price?: number;
};

export type CompanionModel = {
  id: string;
  name: string;
  shopName?: string;
  achievementName?: string;
  description: string;
  rewardLabel?: string;
  rarity?: "common" | "rare" | "epic" | "legendary" | "achievement" | string;
  source?: "shop" | "achievement";
  type: "vrm";
  price?: number;
  unlocked: boolean;
  vrmUrl: string;
  modelUrl?: string;
  thumbnailUrl?: string;
  actions: string[];
  accent: "cyan" | "violet" | "amber" | "indigo" | "rose" | "emerald";
};

export type RoomBackground = {
  id: string;
  name: string;
  description: string;
  imageUrl: string;
  thumbnailUrl?: string;
  accent: "cyan" | "violet" | "amber" | "indigo" | "rose" | "emerald";
  unlocked: boolean;
  price?: number;
};

export type Buddy3DSettings = {
  active_buddy_id: string;
  equipped_model_id: string | null;
  room_background_id: string | null;
  buddy_3d_enabled: boolean;
  activeBuddy: Buddy;
  equippedModel: CompanionModel | null;
  selectedBackground: RoomBackground | null;
  userStats?: Pick<ApiUser, "coins" | "level" | "xp" | "nextLevelXp" | "totalXp">;
};


export type BreakQuestVocabularyItem = {
  word: string;
  meaningVi: string;
  exampleEn: string;
  sourceSentence?: string;
};

export type BreakQuestQuestion = {
  id: string;
  type: "multiple_choice" | string;
  question: string;
  options: string[];
  correctIndex: number;
  explanationVi: string;
};

export type BreakQuest = {
  articleId: string;
  title: string;
  imageUrl?: string | null;
  summaryVi: string;
  englishPassage: string;
  vocabulary: BreakQuestVocabularyItem[];
  questions: BreakQuestQuestion[];
  companionLines: string[];
  source: "llm" | "fallback" | string;
};

export type BreakQuestResult = {
  correctCount: number;
  totalQuestions: number;
};

/* ── Proficiency Tracking ─────────────────────────────── */

export type CefrLevel = "A1" | "A2" | "B1" | "B2" | "";

export type ProficiencySkill = {
  skill: string;
  eloRating: number;
  cefrLevel: CefrLevel;
  totalAnswers: number;
  correctAnswers: number;
  accuracy: number;
};

export type UserProficiency = {
  skills: ProficiencySkill[];
  overallCefr: CefrLevel;
  placementCompleted: boolean;
};

export type PlacementQuestionOption = {
  id: string;
  text: string;
};

export type PlacementQuestion = {
  id: string;
  questionText: string;
  options: PlacementQuestionOption[];
  cefrLevel: CefrLevel;
  skill: string;
};

export type PlacementStartResponse = {
  testId: string;
  question: PlacementQuestion;
  totalQuestions: number;
};

export type PlacementAnswerResult = {
  isCorrect: boolean;
  correctOptionId: string;
  currentElo: number;
  questionsRemaining: number;
  nextQuestion: PlacementQuestion | null;
  result: {
    cefrLevel: CefrLevel;
    eloRating: number;
    totalQuestions: number;
    correctAnswers: number;
  } | null;
};

export type PlacementStatus = {
  placementCompleted: boolean;
  cefrLevel: CefrLevel | null;
};
