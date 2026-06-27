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
  hamster: {
    en: {
      description: "Yi is a small hamster that loves running on the wheel, always bringing joy.",
      personality: "Energetic, loves eating seeds.",
    },
    vi: {
      description: "Yi là một bé Hamster nhỏ thích chạy vòng quay, luôn mang lại niềm vui.",
      personality: "Năng động, thích ăn hạt.",
    },
  },
  purin: {
    en: {
      description: "A soft and cute flan that helps melt away your fatigue.",
      personality: "Sweet and soft.",
    },
    vi: {
      description: "Bánh flan mềm mại dễ thương, giúp xua tan mệt mỏi.",
      personality: "Ngọt ngào, mềm mại.",
    },
  },
  kemo: {
    en: {
      description: "A reliable and mature friend.",
      personality: "Calm and warm.",
    },
    vi: {
      description: "Một người bạn trưởng thành đáng tin cậy.",
      personality: "Điềm tĩnh, ấm áp.",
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
  mega: {
    en: {
      chip: "Reward",
      description: "A futuristic tech skin for Chasam.",
      label: "Mega Tech",
    },
    vi: {
      chip: "Reward",
      description: "Skin phong cách công nghệ cao cấp cho Chasam.",
      label: "Mega Tech",
    },
  },
  tenshi: {
    en: {
      chip: "Reward",
      description: "An angelic, pure white skin for Chasam.",
      label: "Tenshi Angel",
    },
    vi: {
      chip: "Reward",
      description: "Skin thiên thần trắng sáng tinh khôi.",
      label: "Tenshi Angel",
    },
  },
  devil: {
    en: {
      chip: "Reward",
      description: "A mischievous devil skin for Chasam.",
      label: "Devil Trick",
    },
    vi: {
      chip: "Reward",
      description: "Skin tiểu quỷ tinh nghịch cá tính.",
      label: "Devil Trick",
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

const topicLabelTranslations: Array<{ en: string; vi: string }> = [
  { en: "Grammar", vi: "Ngữ pháp" },
  { en: "Vocabulary", vi: "Từ vựng" },
  { en: "Reading", vi: "Đọc hiểu" },
  { en: "Listening", vi: "Nghe hiểu" },
  { en: "Pronunciation", vi: "Phát âm" },
  { en: "Adverb", vi: "Trạng từ" },
  { en: "General", vi: "Chung" },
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

export function localizeTopicLabel(value: string, language: string) {
  return localizeMappedText(value, language, topicLabelTranslations);
}
