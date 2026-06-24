import { repairMojibake } from "../utils/repairMojibake";
import { normalizeLanguage, type AppLanguage } from "./index";

type BuddyContent = {
  description?: string;
  personality?: string;
};

type BackgroundContent = {
  description?: string;
  name?: string;
};

type SkinContent = {
  chip: string;
  description: string;
  label: string;
};

const buddyContentById: Record<string, Record<AppLanguage, BuddyContent>> = {
  chasam: {
    en: {
      description: "A sweet mascot buddy designed as the main 2D character in Buddy Room.",
      personality: "Warm, gentle, and a natural fit for the study-room vibe and reward skins.",
    },
    vi: {
      description: "Buddy mascot dễ thương, được dùng làm nhân vật 2D chính trong Buddy Room.",
      personality: "Ấm áp, nhẹ nhàng, hợp với không gian phòng học và các skin reward.",
    },
  },
  lumi: {
    en: {
      description: "Analyzes your progress, suggests lessons, and helps you keep a steady study rhythm.",
      personality: "Smart, energetic, and full of tech-driven study vibes.",
    },
    vi: {
      description: "Phân tích tiến độ, gợi ý bài học và nhắc bạn giữ nhịp học đều.",
      personality: "Thông minh, năng động, nhiều năng lượng công nghệ.",
    },
  },
  miu: {
    en: {
      description: "A gentle companion that cheers you on after each quiz and study mission.",
      personality: "Warm, patient, and perfect for studying steadily without pressure.",
    },
    vi: {
      description: "Đồng hành nhẹ nhàng, động viên bạn sau mỗi quiz và nhiệm vụ học tập.",
      personality: "Ấm áp, kiên nhẫn, phù hợp học đều mỗi ngày.",
    },
  },
  owly: {
    en: {
      description: "Focused on deep recall, smart review, and topic-based learning.",
      personality: "Calm and thoughtful, always ready to point out what needs review next.",
    },
    vi: {
      description: "Tập trung vào ghi nhớ sâu, ôn tập thông minh và học theo chủ đề.",
      personality: "Điềm tĩnh, uyên bác, luôn biết phần nào cần ôn lại.",
    },
  },
  nova: {
    en: {
      description: "A clear, goal-oriented mentor for learners who like structure.",
      personality: "Focused and logical, always breaking lessons into doable checklists.",
    },
    vi: {
      description: "Mentor rõ ràng, phù hợp học viên thích mục tiêu cụ thể.",
      personality: "Tập trung, logic và luôn chia bài học thành checklist dễ làm.",
    },
  },
  ivy: {
    en: {
      description: "Balanced study guidance with a friendly tone and strong emotional awareness.",
      personality: "Thoughtful and supportive, good at balancing discipline with learner feelings.",
    },
    vi: {
      description: "Gợi ý học tập cân bằng, thân thiện và theo sát cảm xúc học tập.",
      personality: "Tinh tế, hỗ trợ, biết cân bằng giữa kỷ luật và cảm xúc.",
    },
  },
  tree: {
    en: {
      description: "A growth-focused buddy that helps you build steady long-term progress.",
      personality: "Calm, warm, and patient about helping you improve a little every day.",
    },
    vi: {
      description: "Buddy hướng growth dài hạn, nhắc bạn học đều và tiến bộ bền vững.",
      personality: "Điềm đạm, ấm áp và kiên trì.",
    },
  },
};

const backgroundContentById: Record<string, Record<AppLanguage, BackgroundContent>> = {
  "cozy-night": {
    en: { name: "Cozy Night", description: "A calm night study corner with soft starlight." },
    vi: { name: "Đêm ấm áp", description: "Góc học đêm với ánh sao dịu." },
  },
  "study-room-sunlit": {
    en: { name: "Sunlit Study Room", description: "A warm learning space filled with early sunlight." },
    vi: { name: "Phòng học nắng sớm", description: "Không gian học tập ấm áp." },
  },
  "pastel-study": {
    en: { name: "Soft Pastel Study", description: "A bright pastel room for light and relaxed study sessions." },
    vi: { name: "Pastel dịu nhẹ", description: "Không gian pastel sáng." },
  },
  "forest-path-bright": {
    en: { name: "Bright Forest Path", description: "A fresh green path through the forest with an easygoing feel." },
    vi: { name: "Lối rừng tươi sáng", description: "Con đường xanh mát giữa rừng." },
  },
  "neon-tech": {
    en: { name: "Neon AI Room", description: "A blue-violet tech theme for a modern Buddy setup." },
    vi: { name: "Phòng AI neon", description: "Phong cách công nghệ xanh tím." },
  },
  "lake-meadow-bright": {
    en: { name: "Morning Lake Meadow", description: "An open lakeside meadow that feels airy and bright." },
    vi: { name: "Hồ cỏ ban mai", description: "Mặt hồ và đồng cỏ rộng mở." },
  },
  "cozy-lounge": {
    en: { name: "Reading Lounge", description: "A relaxed corner with a comfy seat and reading vibe." },
    vi: { name: "Góc đọc sách", description: "Không gian thư giãn với ghế lười." },
  },
};

const chasamSkinContentById: Record<string, Record<AppLanguage, SkinContent>> = {
  default: {
    en: {
      chip: "Starter",
      description: "The clean original look, soft and cozy for the study-room atmosphere.",
      label: "Classic Chasam",
    },
    vi: {
      chip: "Starter",
      description: "Bản gốc gọn gàng, nhẹ nhàng và hợp với không gian phòng học.",
      label: "Classic Chasam",
    },
  },
  maneki: {
    en: {
      chip: "Reward",
      description: "A warm reward skin with just enough sparkle for the room.",
      label: "Maneki Gift",
    },
    vi: {
      chip: "Reward",
      description: "Skin reward ấm áp, nổi bật vừa đủ và hợp với không gian học trong room.",
      label: "Maneki Gift",
    },
  },
};

const missionTranslations: Array<{ en: string; vi: string }> = [
  { en: "Complete 1 Grammar quiz", vi: "Hoàn thành 1 quiz Grammar" },
  { en: "Take a quiz to check today’s knowledge.", vi: "Làm quiz để kiểm tra kiến thức hôm nay." },
  { en: "Review for 15 minutes", vi: "Ôn tập 15 phút" },
  { en: "Review the words you answered incorrectly in the last 3 days.", vi: "Ôn lại các từ đã sai trong 3 ngày gần nhất." },
  { en: "Read 1 short lesson", vi: "Đọc 1 bài học ngắn" },
  { en: "Finish the reading lesson about Present Perfect.", vi: "Hoàn thành bài đọc về Present Perfect." },
  { en: "Keep a 5-day streak", vi: "Giữ streak 5 ngày" },
  { en: "Study at least 15 minutes each day this week.", vi: "Học ít nhất 15 phút mỗi ngày trong tuần." },
  { en: "First quiz", vi: "Quiz đầu tiên" },
  { en: "Finish your first quiz with accuracy above 70%.", vi: "Hoàn thành quiz đầu tiên với độ chính xác trên 70%." },
];

const roadmapTranslations: Array<{ en: string; vi: string }> = [
  {
    en: "Review the Adverb topic before taking another quiz to improve your accuracy.",
    vi: "Ôn lại chủ đề Adverb trước khi làm thêm quiz mới để tăng độ chính xác.",
  },
  {
    en: "Add 15-20 more study minutes today to build a steadier weekly foundation.",
    vi: "Tăng thêm 15-20 phút học trong ngày để xây nền đều hơn cho tuần này.",
  },
  {
    en: "Keep your streak going for one more day so your current learning rhythm stays intact.",
    vi: "Giữ streak thêm 1 ngày nữa để không làm gián đoạn nhịp học hiện tại của bạn.",
  },
];

function fallbackNormalize(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function localizeMappedText(value: string, language: string, entries: Array<{ en: string; vi: string }>) {
  if (!value) return value;

  const lang = normalizeLanguage(language);
  const normalizedValue = fallbackNormalize(value);
  const matched = entries.find(
    (item) => normalizedValue === fallbackNormalize(item.en) || normalizedValue === fallbackNormalize(item.vi),
  );

  if (!matched) return repairMojibake(value) ?? value;
  return repairMojibake(lang === "en" ? matched.en : matched.vi) ?? (lang === "en" ? matched.en : matched.vi);
}

export function getLocalizedBuddyContent<T extends { id: string; description?: string; personality?: string }>(
  buddy: T,
  language: string,
): T {
  const lang = normalizeLanguage(language);
  const localized = buddyContentById[buddy.id]?.[lang];
  if (!localized) return buddy;

  return {
    ...buddy,
    description: repairMojibake(localized.description ?? buddy.description),
    personality: repairMojibake(localized.personality ?? buddy.personality),
  };
}

export function getLocalizedBackgroundContent<T extends { id: string; description?: string; name?: string }>(
  background: T,
  language: string,
): T {
  const lang = normalizeLanguage(language);
  const localized = backgroundContentById[background.id]?.[lang];
  if (!localized) return background;

  return {
    ...background,
    description: repairMojibake(localized.description ?? background.description),
    name: repairMojibake(localized.name ?? background.name),
  };
}

export function getLocalizedChasamSkinContent(skinId: string, language: string): SkinContent | null {
  const lang = normalizeLanguage(language);
  const localized = chasamSkinContentById[skinId]?.[lang];
  if (!localized) return null;

  return {
    chip: repairMojibake(localized.chip) ?? localized.chip,
    description: repairMojibake(localized.description) ?? localized.description,
    label: repairMojibake(localized.label) ?? localized.label,
  };
}

export function localizeRoadmapText(value: string, language: string) {
  return localizeMappedText(value, language, roadmapTranslations);
}

export function localizeMissionText(value: string, language: string) {
  return localizeMappedText(value, language, missionTranslations);
}
