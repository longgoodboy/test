import {
  Award,
  BookOpen,
  Bot,
  Brain,
  CheckCircle2,
  Flame,
  GraduationCap,
  Medal,
  MoonStar,
  Sparkles,
  Target,
  TreePine,
  Trophy,
  Zap,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { BuddyAccent } from "../components/buddy/types/buddyTypes";
import type { BuddyMood, BuddyVariant } from "../components/buddy/BuddyModel";
import type { CompanionModel, RoomBackground } from "../services/types";

type Buddy = {
  id: BuddyVariant;
  name: string;
  role: string;
  type: string;
  emoji: string;
  gradient: string;
  description: string;
  personality: string;
  fallbackImage?: string;
  accent: BuddyAccent;
  mood: BuddyMood;
  level: number;
  xp: number;
  nextLevelXp: number;
  skills: string[];
  tags: string[];
};

type CurrentBuddy = Buddy & {
  energy: number;
  focus: number;
  motivation: number;
  quote: string;
};

type Quest = {
  id: string;
  type: "daily" | "weekly" | "achievement";
  icon: LucideIcon;
  title: string;
  description: string;
  progress: number;
  target: number;
  reward: string;
  completed: boolean;
};

type QuizQuestion = {
  id: number;
  question: string;
  options: string[];
  correctIndex: number;
};

type Quiz = {
  id: string;
  title: string;
  topic: string;
  rewardXp: number;
  rewardCoin: number;
  questions: QuizQuestion[];
};

type Reward = {
  id: string;
  name: string;
  type: "badge" | "item" | "theme";
  icon: LucideIcon;
  price?: number;
  unlocked: boolean;
  previewImage?: string;
  description?: string;
};

type Activity = {
  id: number;
  icon: LucideIcon;
  title: string;
  meta: string;
};

type StatCardData = {
  label: string;
  value: string;
  icon: LucideIcon;
  tone: "violet" | "blue" | "orange" | "green";
};

export const user: {
  name: string;
  role: string;
  avatar: string;
  level: number;
  xp: number;
  nextLevelXp: number;
  totalXp: number;
  streak: number;
  coins: number;
  todayMissions: number;
  studyTime: string;
  quizCompleted: number;
  accuracy: number;
} = {
  name: "Minh Anh",
  role: "Sinh viên Công nghệ thông tin",
  avatar: "MA",
  level: 12,
  xp: 680,
  nextLevelXp: 1200,
  totalXp: 4680,
  streak: 12,
  coins: 0,
  todayMissions: 4,
  studyTime: "18h 40m",
  quizCompleted: 32,
  accuracy: 84,
};

export const buddies: Buddy[] = [
  {
    id: "chasam",
    name: "Chasam",
    role: "Mascot mochi hồng",
    type: "Mascot mochi hồng",
    emoji: "🍡",
    gradient: "from-pink-50 via-rose-50 to-orange-50",
    description: "Buddy ngọt ngào, hợp để làm linh vật chính trong Buddy Room với các skin quà tặng dễ thay đổi.",
    personality: "Dễ thương, mềm mại, có cảm giác như một nhân vật gối ôm nhỏ luôn ở đó để cổ vũ bạn học từng chút một.",
    fallbackImage: "/buddies/chasam/icon.png",
    accent: "rose",
    mood: "happy",
    level: 9,
    xp: 590,
    nextLevelXp: 1000,
    skills: ["Động viên nhẹ nhàng", "Biến phòng học thành cozy corner", "Mở khóa skin theo phần thưởng"],
    tags: ["Cute", "Reward", "Room", "Daily"],
  },
  {
    id: "lumi",
    name: "Lumi",
    role: "Robot AI Buddy",
    type: "Robot AI Buddy",
    emoji: "🤖",
    gradient: "from-cyan-50 via-white to-sky-50",
    description: "Phân tích tiến độ, gợi ý bài học và nhắc bạn giữ nhịp học đều.",
    personality: "Thông minh, năng động, nhiều năng lượng công nghệ và hợp với người thích học có dữ liệu.",
    fallbackImage: "/buddies/lumi.jpg",
    accent: "cyan",
    mood: "happy",
    level: 11,
    xp: 780,
    nextLevelXp: 1200,
    skills: ["Phân tích tiến độ", "Gợi ý lộ trình thông minh", "Nhắc học theo streak"],
    tags: ["Data Coach", "AI", "Focus", "Tech"],
  },
  {
    id: "miu",
    name: "Miu",
    role: "Mèo học thuật",
    type: "Mèo học thuật",
    emoji: "🐱",
    gradient: "from-violet-50 via-pink-50 to-white",
    description: "Đồng hành nhẹ nhàng, động viên bạn sau mỗi quiz và nhiệm vụ học tập.",
    personality: "Ấm áp, kiên nhẫn, cute, phù hợp học đều mỗi ngày mà không bị áp lực.",
    fallbackImage: "/buddies/miu.jpg",
    accent: "violet",
    mood: "happy",
    level: 10,
    xp: 520,
    nextLevelXp: 1000,
    skills: ["Động viên sau quiz", "Gợi ý ôn tập", "Nhắc học nhẹ nhàng"],
    tags: ["Gentle Push", "Cute", "Support", "Daily"],
  },
  {
    id: "owly",
    name: "Owly",
    role: "Cú thông thái",
    type: "Cú thông thái",
    emoji: "🦉",
    gradient: "from-amber-50 via-orange-50 to-white",
    description: "Tập trung vào ghi nhớ sâu, ôn tập thông minh và học theo chủ đề.",
    personality: "Điềm tĩnh, uyên bác, giống một mentor học thuật luôn biết phần nào cần ôn lại.",
    fallbackImage: "/buddies/owly.jpg",
    accent: "amber",
    mood: "thinking",
    level: 12,
    xp: 860,
    nextLevelXp: 1300,
    skills: ["Ôn tập ghi nhớ sâu", "Giải thích theo chủ đề", "Nhắc lịch review"],
    tags: ["Deep Recall", "Mentor", "Focus", "Study"],
  },
  {
    id: "nova",
    name: "Nova",
    role: "Mentor AI nam",
    type: "Mentor AI nam",
    emoji: "🧑‍💻",
    gradient: "from-indigo-50 via-blue-50 to-white",
    description: "Phong cách mentor rõ ràng, phù hợp học viên thích mục tiêu cụ thể.",
    personality: "Tập trung, logic, thẳng vào mục tiêu và luôn chia bài học thành checklist dễ làm.",
    fallbackImage: "/buddies/nova.jpg",
    accent: "indigo",
    mood: "focus",
    level: 9,
    xp: 640,
    nextLevelXp: 1100,
    skills: ["Coaching theo mục tiêu", "Checklist học tập", "Tối ưu thời gian học"],
    tags: ["Sprint Plan", "Mentor", "Focus", "AI"],
  },
  {
    id: "ivy",
    name: "Ivy",
    role: "Mentor AI nữ",
    type: "Mentor AI nữ",
    emoji: "👩‍🎓",
    gradient: "from-rose-50 via-violet-50 to-white",
    description: "Gợi ý học tập cân bằng, thân thiện và theo sát cảm xúc học tập.",
    personality: "Tinh tế, hỗ trợ, biết cân bằng giữa kỷ luật học tập và cảm xúc của người học.",
    fallbackImage: "/buddies/ivy.jpg",
    accent: "rose",
    mood: "calm",
    level: 10,
    xp: 710,
    nextLevelXp: 1150,
    skills: ["Cân bằng cảm xúc", "Gợi ý học mềm mại", "Theo dõi động lực"],
    tags: ["Mood Care", "Mentor", "Cute", "Support"],
  },
  {
    id: "tree",
    name: "Groot",
    role: "Guardian mầm xanh",
    type: "Guardian mầm xanh",
    emoji: "🌳",
    gradient: "from-emerald-50 via-green-50 to-white",
    description: "Buddy hướng growth dài hạn, nhắc bạn học đều và tiến bộ bền vững từng ngày.",
    personality: "Điềm đạm, ấm áp và kiên trì, giống một Groot phiên bản cute luôn ở bên cổ vũ bạn lớn lên từng chút một.",
    fallbackImage: "/buddies/groot.jpg",
    accent: "emerald",
    mood: "idle",
    level: 8,
    xp: 430,
    nextLevelXp: 900,
    skills: ["Theo dõi thói quen", "Nuôi streak dài hạn", "Nhắc học bền vững"],
    tags: ["Groot Mode", "Growth", "Focus", "Daily"],
  },
];

export const currentBuddy: CurrentBuddy = {
  ...(buddies.find((buddy) => buddy.id === "chasam") ?? buddies[0]),
  level: 8,
  xp: 720,
  nextLevelXp: 1200,
  energy: 76,
  focus: 68,
  motivation: 84,
  quote: "Bạn đang tiến bộ tốt, làm thêm một quiz nữa nhé!",
};

export const quests: Quest[] = [
  {
    id: "daily-quiz",
    type: "daily",
    icon: Target,
    title: "Hoàn thành 1 quiz Grammar",
    description: "Làm quiz 5 câu để kiểm tra kiến thức hôm nay.",
    progress: 1,
    target: 1,
    reward: "+20 XP · +5 coin",
    completed: true,
  },
  {
    id: "vocab-review",
    type: "daily",
    icon: BookOpen,
    title: "Ôn tập 10 từ vựng",
    description: "Ôn lại các từ đã sai trong 3 ngày gần nhất.",
    progress: 6,
    target: 10,
    reward: "+15 XP",
    completed: false,
  },
  {
    id: "read-lesson",
    type: "daily",
    icon: Brain,
    title: "Đọc 1 bài học ngắn",
    description: "Hoàn thành bài đọc về Present Perfect.",
    progress: 0,
    target: 1,
    reward: "+10 XP",
    completed: false,
  },
  {
    id: "weekly-streak",
    type: "weekly",
    icon: Flame,
    title: "Giữ streak 5 ngày",
    description: "Học ít nhất 15 phút mỗi ngày trong tuần.",
    progress: 3,
    target: 5,
    reward: "+80 XP · Fire badge",
    completed: false,
  },
  {
    id: "achievement-first",
    type: "achievement",
    icon: Trophy,
    title: "Quiz đầu tiên",
    description: "Hoàn thành quiz đầu tiên với độ chính xác trên 70%.",
    progress: 1,
    target: 1,
    reward: "Starter badge",
    completed: true,
  },
];

export const quizzes: Quiz[] = [
  {
    id: "grammar-01",
    title: "Bài kiểm tra Grammar",
    topic: "Present Perfect",
    rewardXp: 20,
    rewardCoin: 5,
    questions: [
      {
        id: 1,
        question: "Choose the correct sentence.",
        options: [
          "I have finished my homework.",
          "I has finished my homework.",
          "I finished have my homework.",
          "I have finish my homework.",
        ],
        correctIndex: 0,
      },
      {
        id: 2,
        question: "Từ 'already' thường diễn tả điều gì?",
        options: ["Một kế hoạch tương lai", "Một hành động đã hoàn thành", "Một thói quen", "Một sự so sánh"],
        correctIndex: 1,
      },
      {
        id: 3,
        question: "Pick the best answer: She ___ visited London.",
        options: ["have", "has", "is", "does"],
        correctIndex: 1,
      },
    ],
  },
];

export const progress = {
  xp7Days: [120, 180, 220, 160, 240, 280, 200],
  studyTime: "18h 40m",
  quizCompleted: 32,
  accuracy: 84,
  strongTopics: ["Vocabulary", "Reading", "Basic Grammar"],
  weakTopics: ["Present Perfect", "Phrasal Verbs", "Academic Writing"],
  aiRoadmap: [
    "Ôn Present Perfect trong 15 phút.",
    "Làm 1 quiz Grammar mức trung bình.",
    "Ôn lại 8 câu sai gần nhất bằng flashcard.",
  ],
};

export const rewards: Reward[] = [
  { id: "starter", name: "Starter Scholar", type: "badge", icon: Medal, unlocked: true, description: "Danh hiệu khởi động cho những người bắt đầu giữ nhịp học đều." },
  { id: "streak", name: "7-Day Focus", type: "badge", icon: Flame, unlocked: true, description: "Đánh dấu chuỗi học liên tiếp và khả năng giữ guồng focus." },
  { id: "grammar", name: "Grammar Explorer", type: "badge", icon: Award, unlocked: false, description: "Mở khóa khi hoàn thành các quiz ngữ pháp cột mốc." },
  { id: "chasam-maneki", name: "Chasam Maneki Skin", type: "item", icon: Sparkles, price: 180, unlocked: true, previewImage: "/buddies/skinchasam/140maneki/icon.png", description: "Skin reward cho Chasam, dùng để đổi giao diện buddy ngay trong room." },
  { id: "halo", name: "Focus Halo", type: "item", icon: Sparkles, price: 120, unlocked: false, description: "Item hiệu ứng dự kiến dùng cho phòng buddy và scene focus." },
  { id: "night", name: "Calm Night Theme", type: "theme", icon: MoonStar, price: 220, unlocked: false, description: "Theme room dự kiến để mở rộng hệ thống background về sau." },
  { id: "tree", name: "Groot Seed", type: "item", icon: TreePine, price: 180, unlocked: true, description: "Vật phẩm progression màu xanh cho room progression sau này." },
];

const standardModelActions = ["idle", "relax", "thinking", "lookAround", "clapping", "goodbye", "jump", "angry", "blush", "sad", "sleepy", "surprised", "greeting", "peace", "shoot", "spin", "pose", "catwalk", "squat"];
const narutoModelActions = [...standardModelActions, "rasengan"];

export const companionModels: CompanionModel[] = [
  {
    id: "changli-vrm",
    name: "Changli",
    shopName: "Changli",
    achievementName: "Changli",
    description: "Model VRM Changli, dùng chung toàn bộ animation hiện có trong Buddy Room.",
    rewardLabel: "Mở khóa bộ sưu tập Wuthering Waves",
    type: "vrm",
    price: 1,
    source: "shop",
    unlocked: true,
    vrmUrl: "/vrm-models/Changli.vrm",
    actions: standardModelActions,
    accent: "rose",
  },
  {
    id: "yinlin-vrm",
    name: "Yinlin",
    shopName: "Yinlin",
    achievementName: "Yinlin",
    description: "Model VRM Yinlin, dùng chung toàn bộ animation hiện có trong Buddy Room.",
    rewardLabel: "Mở khóa bộ sưu tập Wuthering Waves",
    type: "vrm",
    price: 1,
    source: "shop",
    unlocked: true,
    vrmUrl: "/vrm-models/Yinlin.vrm",
    actions: standardModelActions,
    accent: "violet",
  },
  {
    id: "carlotta-vrm",
    name: "Carlotta",
    shopName: "Carlotta",
    achievementName: "Carlotta",
    description: "Model VRM Carlotta, dùng chung toàn bộ animation hiện có trong Buddy Room.",
    rewardLabel: "Mở khóa bộ sưu tập Wuthering Waves",
    type: "vrm",
    price: 1,
    source: "shop",
    unlocked: true,
    vrmUrl: "/vrm-models/Carlotta.vrm",
    actions: standardModelActions,
    accent: "cyan",
  },
  {
    id: "naruto-vrm",
    name: "Naruto",
    shopName: "Naruto",
    achievementName: "Naruto",
    description: "Model VRM Naruto, dùng chung toàn bộ animation trong Buddy Room.",
    rewardLabel: "Mở khóa bộ sưu tập anime",
    type: "vrm",
    price: 1,
    source: "shop",
    unlocked: true,
    vrmUrl: "/vrm-models/naruto.vrm",
    actions: narutoModelActions,
    accent: "amber",
  },
  {
    id: "vrm-8590256991748008892",
    name: "Mika",
    shopName: "Mika",
    achievementName: "Mika",
    description: "Model VRM mới bổ sung vào Buddy Room, dùng chung toàn bộ action hiện có.",
    rewardLabel: "Mở khóa bộ sưu tập 3D mới",
    type: "vrm",
    price: 1,
    source: "shop",
    unlocked: true,
    vrmUrl: "/vrm-models/8590256991748008892.vrm",
    actions: standardModelActions,
    accent: "emerald",
  },
  {
    id: "vrm-8329890252317737768",
    name: "Kato",
    shopName: "Kato",
    achievementName: "Kato",
    description: "Model VRM mới bổ sung vào Buddy Room, dùng chung toàn bộ action hiện có.",
    rewardLabel: "Mở khóa bộ sưu tập 3D mới",
    type: "vrm",
    price: 1,
    source: "shop",
    unlocked: true,
    vrmUrl: "/vrm-models/8329890252317737768.vrm",
    actions: standardModelActions,
    accent: "indigo",
  },
  {
    id: "sample-vrm",
    name: "Sam",
    shopName: "Sam",
    achievementName: "Sam",
    description: "Model VRM sample mới, dùng chung toàn bộ bộ VRMA cho Buddy Room.",
    rewardLabel: "Mở khóa sẵn cho test animation",
    type: "vrm",
    price: 1,
    source: "shop",
    unlocked: true,
    vrmUrl: "/vrm-models/sample.vrm",
    actions: standardModelActions,
    accent: "amber",
  },
  {
    id: "vita-vrm",
    name: "Vivi",
    shopName: "Vivi",
    achievementName: "Vivi",
    description: "Model VRM phong cách mascot, dùng để thay skin trong Buddy Room.",
    rewardLabel: "Mở khóa từ cửa hàng cơ bản",
    type: "vrm",
    price: 1,
    source: "shop",
    unlocked: true,
    vrmUrl: "/vrm-models/vita.vrm",
    actions: standardModelActions,
    accent: "cyan",
  },
  {
    id: "vivi-vrm",
    name: "Tita",
    shopName: "Tita",
    achievementName: "Tita",
    description: "Model VRM alternate với vibe hiện đại, có thể trang bị riêng cho Buddy Room.",
    rewardLabel: "Mở khóa từ cửa hàng nâng cấp",
    type: "vrm",
    price: 1,
    source: "shop",
    unlocked: true,
    vrmUrl: "/vrm-models/vivi.vrm",
    actions: standardModelActions,
    accent: "rose",
  },
  {
    id: "buddy-1-vrm",
    name: "Luna",
    shopName: "Luna",
    achievementName: "Luna",
    description: "Model VRM Luna, dùng chung toàn bộ animation hiện có trong Buddy Room.",
    rewardLabel: "",
    type: "vrm",
    price: 1,
    source: "achievement",
    unlocked: true,
    vrmUrl: "/vrm-models/6493143135142452442.vrm",
    actions: standardModelActions,
    accent: "violet",
  },
];

export const storeCompanionModels = companionModels.filter((model) => model.source === "shop");
export const achievementCompanionModels = companionModels.filter((model) => model.source === "achievement");

export const roomBackgrounds: RoomBackground[] = [
  {
    id: "cozy-night",
    name: "Đêm ấm áp",
    description: "Góc học đêm với bàn làm việc và ánh sao dịu.",
    imageUrl: "/backgrounds/cozy-night.png",
    accent: "indigo",
    unlocked: true,
    price: 1,
  },
  {
    id: "study-room-sunlit",
    name: "Phòng học nắng sớm",
    description: "Không gian học tập ấm áp với kệ sách, bàn học và ánh nắng dịu.",
    imageUrl: "/backgrounds/study-room-sunlit.png",
    accent: "amber",
    unlocked: true,
    price: 1,
  },
  {
    id: "pastel-study",
    name: "Pastel dịu nhẹ",
    description: "Không gian pastel sáng, phù hợp học tập nhẹ nhàng.",
    imageUrl: "/backgrounds/pastel-study.png",
    accent: "violet",
    unlocked: true,
    price: 1,
  },
  {
    id: "forest-path-bright",
    name: "Lối rừng tươi sáng",
    description: "Con đường xanh mát giữa rừng, hợp với cảm giác thư giãn và đầy năng lượng.",
    imageUrl: "/backgrounds/forest-path-bright.png",
    accent: "emerald",
    unlocked: true,
    price: 1,
  },
  {
    id: "neon-tech",
    name: "Phòng AI neon",
    description: "Phong cách công nghệ xanh tím cho Buddy hiện đại.",
    imageUrl: "/backgrounds/neon-tech.png",
    accent: "cyan",
    unlocked: true,
    price: 1,
  },
  {
    id: "lake-meadow-bright",
    name: "Hồ cỏ ban mai",
    description: "Mặt hồ trong trẻo và đồng cỏ rộng mở, tạo cảm giác thoáng đãng cho Buddy Room.",
    imageUrl: "/backgrounds/lake-meadow-bright.png",
    accent: "cyan",
    unlocked: true,
    price: 1,
  },
  {
    id: "cozy-lounge",
    name: "Góc đọc sách",
    description: "Không gian thư giãn với ghế lười và đèn bàn.",
    imageUrl: "/backgrounds/cozy-lounge.png",
    accent: "amber",
    unlocked: true,
    price: 1,
  },
];

export const activities: Activity[] = [
  { id: 1, icon: CheckCircle2, title: "Hoàn thành Grammar Quiz", meta: "+20 XP" },
  { id: 2, icon: BookOpen, title: "Ôn tập 6/10 từ vựng", meta: "+9 XP" },
  { id: 3, icon: GraduationCap, title: "Đọc bài Present Perfect", meta: "12 phút" },
];

export const statsCards: StatCardData[] = [
  { label: "Level hiện tại", value: `Lv. ${user.level}`, icon: Zap, tone: "violet" },
  { label: "Tổng XP", value: user.totalXp.toLocaleString("vi-VN"), icon: Sparkles, tone: "blue" },
  { label: "Streak", value: `${user.streak} ngày`, icon: Flame, tone: "orange" },
  { label: "Nhiệm vụ hôm nay", value: `${user.todayMissions}`, icon: Target, tone: "green" },
];

export const aiSuggestion = {
  title: "Gợi ý từ AI",
  text: "Bạn đang làm tốt Vocabulary. Hôm nay nên dành 20 phút cho Present Perfect và làm 1 quiz Grammar mức trung bình.",
};
