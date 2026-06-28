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
  systemPrompt?: string;
  greeting?: string;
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
    id: "kanisan",
    name: "Kanisan",
    role: "Cua vui vẻ",
    type: "Cua vui vẻ",
    emoji: "🦀",
    gradient: "from-orange-50 via-red-50 to-white",
    description: "Cua nhỏ sẵn sàng đồng hành cùng bạn qua từng bài học một cách thư giãn.",
    personality: "Thoải mái, vui vẻ, không áp lực.",
    fallbackImage: "/buddies/kanisan/icon.png",
    accent: "rose",
    mood: "happy",
    level: 1,
    xp: 0,
    nextLevelXp: 500,
    skills: ["Đồng hành thư giãn"],
    tags: ["Chill", "Relax", "Daily"],
  },
  {
    id: "c01",
    name: "C-01",
    role: "Trợ thủ máy",
    type: "Trợ thủ máy",
    emoji: "🤖",
    gradient: "from-slate-50 via-gray-100 to-white",
    description: "C-01 là trợ lý học tập chính xác và đáng tin cậy.",
    personality: "Kỷ luật, đúng giờ, tập trung cao.",
    fallbackImage: "/buddies/C-01/icon.jpg",
    accent: "indigo",
    mood: "focus",
    level: 5,
    xp: 200,
    nextLevelXp: 800,
    skills: ["Nhắc nhở đúng giờ"],
    tags: ["Tech", "Focus", "Strict"],
  },
  {
    id: "pichu",
    name: "Pichu",
    role: "Tia chớp nhỏ",
    type: "Tia chớp nhỏ",
    emoji: "⚡",
    gradient: "from-yellow-50 via-amber-50 to-white",
    description: "Pichu mang năng lượng bùng nổ giúp bạn học tập hăng hái.",
    personality: "Năng động, cháy hết mình.",
    fallbackImage: "/buddies/Pichu/icon.png",
    accent: "amber",
    mood: "excited",
    level: 10,
    xp: 500,
    nextLevelXp: 1200,
    skills: ["Tiếp thêm năng lượng"],
    tags: ["Energy", "Speed", "Fun"],
  },
  {
    id: "hamster",
    name: "Yi",
    role: "Hamster Yi",
    type: "Hamster Yi",
    emoji: "ðŸ¹",
    gradient: "from-orange-50 via-amber-50 to-white",
    systemPrompt: "You are Yi, a cheerful hamster buddy...",
    greeting: "Xin chào! Mình là Yi đây!",
    description: "Yi là một bé Hamster nhỏ thích chạy vòng quay, luôn mang lại niềm vui.",
    personality: "Năng động, thích ăn hạt.",
    fallbackImage: "/buddies/hamster/icon.png",
    accent: "amber",
    mood: "happy",
    level: 1,
    xp: 0,
    nextLevelXp: 500,
    skills: ["Đồng hành vui vẻ"],
    tags: ["Cute", "Active", "Fun"],
  },
  {
    id: "purin",
    name: "Purin",
    role: "Purin đáng yêu",
    type: "Purin đáng yêu",
    emoji: "🍮",
    gradient: "from-yellow-50 via-orange-50 to-white",
    description: "Bánh flan mềm mại dễ thương, giúp xua tan mệt mỏi.",
    personality: "Ngọt ngào, mềm mại.",
    fallbackImage: "/buddies/purin/icon.png",
    accent: "yellow",
    mood: "happy",
    level: 1,
    xp: 0,
    nextLevelXp: 500,
    skills: ["Xoa dịu tâm hồn"],
    tags: ["Sweet", "Relax", "Cute"],
  },
  {
    id: "kemo",
    name: "Kemo",
    role: "Sói già thân thiện",
    type: "Sói già thân thiện",
    emoji: "🐺",
    gradient: "from-stone-50 via-gray-100 to-white",
    description: "Một người bạn trưởng thành đáng tin cậy.",
    personality: "Điềm tĩnh, ấm áp.",
    fallbackImage: "/buddies/kemo/icon.jpg",
    accent: "stone",
    mood: "focus",
    level: 1,
    xp: 0,
    nextLevelXp: 500,
    skills: ["Hướng dẫn tận tình"],
    tags: ["Mature", "Reliable", "Chill"],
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
  { id: "chasam-maneki", name: "Chasam Maneki Skin", type: "item",    icon: Sparkles,
    price: 180,
    unlocked: true,
    previewImage: "/buddies/skinchasam/140maneki/icon.png",
    description: "Skin reward cho Chasam, dùng để đổi giao diện buddy ngay trong room.",
  },
  {
    id: "chasam-mega",
    name: "Chasam Mega Skin",
    type: "item",
    icon: Sparkles,
    price: 200,
    unlocked: true,
    previewImage: "/buddies/skinchasam/045mega/icon.png",
    description: "Skin phong cách công nghệ cao cấp cho Chasam.",
  },
  {
    id: "chasam-tenshi",
    name: "Chasam Tenshi Skin",
    type: "item",
    icon: Sparkles,
    price: 250,
    unlocked: true,
    previewImage: "/buddies/skinchasam/050tenshi/icon.png",
    description: "Skin thiên thần trắng sáng tinh khôi.",
  },
  {
    id: "chasam-devil",
    name: "Chasam Devil Skin",
    type: "item",
    icon: Sparkles,
    price: 250,
    unlocked: true,
    previewImage: "/buddies/skinchasam/059devil/icon.png",
    description: "Skin tiểu quỷ tinh nghịch cá tính.",
  },
  {
    id: "potion-energy", name: "Focus Halo", type: "item", icon: Sparkles, price: 120, unlocked: false, description: "Item hiệu ứng dự kiến dùng cho phòng buddy và scene focus." },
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
  {
    id: "cozy-2d-room",
    name: "Cozy 2D Room",
    description: "A soft and warm study room tuned for 2D buddies.",
    imageUrl: "/2d_backgrounds/cozy_study_room.png",
    accent: "amber",
    unlocked: true,
    price: 1,
  },
  {
    id: "plant-2d-room",
    name: "Plant 2D Room",
    description: "A bright pastel study room with plants for a fresh mood.",
    imageUrl: "/2d_backgrounds/bright plant-themed study room.png",
    accent: "emerald",
    unlocked: true,
    price: 1,
  },
  {
    id: "night-2d-room",
    name: "Night 2D Room",
    description: "A dreamy moonlit room for calm late-night study.",
    imageUrl: "/2d_backgrounds/calm night study room.png",
    accent: "indigo",
    unlocked: true,
    price: 1,
  },
  {
    id: "space-2d-room",
    name: "Space 2D Room",
    description: "A floating cosmic study room with a soft dreamy glow.",
    imageUrl: "/2d_backgrounds/a dreamy space-themed study room.png",
    accent: "violet",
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
