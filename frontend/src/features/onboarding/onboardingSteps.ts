export type OnboardingStep = {
  beforeStep?: "openMobileMenu";
  id: string;
  messageKey: string;
  mobileTarget?: string;
  missionKey?: string;
  optional?: boolean;
  placement?: "top" | "bottom" | "center";
  route?: string;
  speechText?: {
    en?: string | null;
    vi?: string | null;
  };
  target?: string;
  waitMs?: number;
  titleKey: string;
  voiceText?: {
    en?: string | null;
    vi?: string | null;
  };
};

export const HOME_ROUTE = "/dashboard";

export type OnboardingAudience = "authenticated" | "guest";

const warnedMissingVoiceTextStepIds = new Set<string>();

function buildVoiceText(vi: string, en: string) {
  return { en, vi };
}

const authenticatedOnboardingSteps: OnboardingStep[] = [
  {
    id: "welcome",
    messageKey: "onboarding.welcomeMessage",
    placement: "center",
    route: HOME_ROUTE,
    titleKey: "onboarding.welcomeTitle",
    voiceText: buildVoiceText(
      "Chào mừng bạn đến với Buddy Study. Mình sẽ dẫn bạn đi một vòng ngắn để bắt đầu thật dễ dàng.",
      "Welcome to Buddy Study. I will walk with you through a short tour so getting started feels easy.",
    ),
  },
  {
    id: "quiz",
    messageKey: "onboarding.quizMessage",
    route: HOME_ROUTE,
    target: '[data-onboarding="home-start-quiz"]',
    titleKey: "onboarding.quizTitle",
    voiceText: buildVoiceText(
      "Đây là lối vào nhanh nhất để bạn bắt đầu một buổi quiz mới.",
      "This is the fastest way to start a new quiz session.",
    ),
  },
  {
    id: "quiz-session",
    messageKey: "onboarding.quizSessionMessage",
    route: "/quiz",
    target: '[data-onboarding="quiz-action"]',
    titleKey: "onboarding.quizSessionTitle",
    voiceText: buildVoiceText(
      "Sau khi chọn nội dung học, bạn bấm nút này để tạo phiên quiz và vào buổi học thật.",
      "After choosing what to study, press this button to create the quiz session and begin.",
    ),
  },
  {
    id: "pomodoro",
    messageKey: "onboarding.pomodoroMessage",
    optional: true,
    route: "/quiz",
    target: '[data-onboarding="pomodoro-entry"]',
    waitMs: 9000,
    titleKey: "onboarding.pomodoroTitle",
    voiceText: buildVoiceText(
      "Khi cần nghỉ ngắn, bạn có thể mở Pomodoro ở đây để giữ nhịp học ổn định.",
      "When you need a short break, open Pomodoro here to keep your study rhythm steady.",
    ),
  },
  {
    beforeStep: "openMobileMenu",
    id: "coins",
    messageKey: "onboarding.coinsMessage",
    mobileTarget: '[data-onboarding="mobile-coins"]',
    route: HOME_ROUTE,
    target: '[data-onboarding="header-coins"]',
    titleKey: "onboarding.coinsTitle",
    voiceText: buildVoiceText(
      "Đây là nơi bạn xem số xu đã tích lũy sau mỗi lần học.",
      "This is where you can quickly check the coins you have earned.",
    ),
  },
  {
    beforeStep: "openMobileMenu",
    id: "store-buddy-room",
    messageKey: "onboarding.storeBuddyRoomMessage",
    mobileTarget: '[data-onboarding="nav-shop"]',
    route: "/buddy-3d",
    target: '[data-onboarding="nav-shop"]',
    titleKey: "onboarding.storeBuddyRoomTitle",
    voiceText: buildVoiceText(
      "Đây là cửa hàng để bạn dùng xu mở khóa vật phẩm và cá nhân hóa trải nghiệm học.",
      "This is the store where you spend coins to unlock items and personalize your study space.",
    ),
  },
  {
    id: "tutor",
    messageKey: "onboarding.tutorMessage",
    placement: "center",
    route: HOME_ROUTE,
    titleKey: "onboarding.tutorTitle",
    voiceText: buildVoiceText(
      "Khi cần gợi ý hay muốn xem lại hướng dẫn, cứ gọi mình. Mình luôn ở đây để hỗ trợ bạn.",
      "Whenever you need a hint or want to replay the guide, call me. I am always here to help.",
    ),
  },
];

const guestOnboardingSteps: OnboardingStep[] = [
  {
    id: "guest-welcome",
    messageKey: "onboarding.guestWelcomeMessage",
    placement: "center",
    route: HOME_ROUTE,
    titleKey: "onboarding.guestWelcomeTitle",
    voiceText: buildVoiceText(
      "Chào mừng bạn đến với Guest Pass. Mình sẽ dẫn bạn xem nhanh những khu vực chính của app.",
      "Welcome to Guest Pass. I will give you a quick look around the main parts of the app.",
    ),
  },
  {
    id: "guest-dashboard",
    messageKey: "onboarding.guestDashboardMessage",
    route: HOME_ROUTE,
    target: '[data-onboarding="buddy-room-entry"]',
    titleKey: "onboarding.guestDashboardTitle",
    voiceText: buildVoiceText(
      "Đây là khu tổng quan để bạn nhìn nhanh vòng học và các lối vào chính.",
      "This overview helps you quickly see the study loop and the main entry points.",
    ),
  },
  {
    id: "guest-quiz",
    messageKey: "onboarding.guestQuizMessage",
    route: "/quiz",
    target: '[data-onboarding="quiz-page"]',
    titleKey: "onboarding.guestQuizTitle",
    voiceText: buildVoiceText(
      "Khu vực quiz cho bạn xem cách chọn nội dung học và bắt đầu từng buổi làm bài.",
      "The quiz area shows how you choose what to study and start each learning session.",
    ),
  },
  {
    beforeStep: "openMobileMenu",
    id: "guest-store-room",
    messageKey: "onboarding.guestStoreRoomMessage",
    mobileTarget: '[data-onboarding="nav-buddy-room"]',
    route: "/buddy-room",
    target: '[data-onboarding="nav-buddy-room"]',
    titleKey: "onboarding.guestStoreRoomTitle",
    voiceText: buildVoiceText(
      "Tại Buddy Room, bạn sẽ hình dung rõ hơn companion đồng hành cùng mình trong app.",
      "Buddy Room helps you picture how your companion will join you inside the app.",
    ),
  },
  {
    beforeStep: "openMobileMenu",
    id: "guest-coins",
    messageKey: "onboarding.guestCoinsMessage",
    mobileTarget: '[data-onboarding="mobile-coins"]',
    route: HOME_ROUTE,
    target: '[data-onboarding="header-coins"]',
    titleKey: "onboarding.guestCoinsTitle",
    voiceText: buildVoiceText(
      "Hệ thống xu và phần thưởng giúp việc học vui hơn và có thêm động lực quay lại.",
      "Coins and rewards make studying feel lighter and give you a reason to come back.",
    ),
  },
  {
    id: "guest-profile",
    messageKey: "onboarding.guestProfileMessage",
    route: "/profile",
    target: '[data-onboarding="profile-settings"]',
    titleKey: "onboarding.guestProfileTitle",
    voiceText: buildVoiceText(
      "Trong Hồ sơ, bạn có thể nâng cấp tài khoản và mở lại hướng dẫn bất cứ lúc nào.",
      "In Profile, you can upgrade your account and reopen this guide whenever you want.",
    ),
  },
  {
    id: "guest-tutor",
    messageKey: "onboarding.guestTutorMessage",
    placement: "center",
    route: HOME_ROUTE,
    titleKey: "onboarding.guestTutorTitle",
    voiceText: buildVoiceText(
      "Nếu bạn cần giải thích nhanh hay một lời nhắc nhỏ, tutor sẽ luôn đồng hành cùng bạn.",
      "If you need a quick explanation or a reminder, your tutor will always stay close.",
    ),
  },
];

export function getOnboardingSteps(audience: OnboardingAudience) {
  return audience === "guest" ? guestOnboardingSteps : authenticatedOnboardingSteps;
}

export function resolveOnboardingVoiceText(
  step: OnboardingStep,
  language: string,
  resolveText: (key: string) => string,
) {
  const localizedVoiceText = language.startsWith("en") ? step.voiceText?.en : step.voiceText?.vi;
  if (typeof localizedVoiceText === "string" && localizedVoiceText.trim()) {
    return localizedVoiceText.trim();
  }

  const localizedSpeechText = language.startsWith("en") ? step.speechText?.en : step.speechText?.vi;
  if (typeof localizedSpeechText === "string" && localizedSpeechText.trim()) {
    return localizedSpeechText.trim();
  }

  if (import.meta.env.DEV && !warnedMissingVoiceTextStepIds.has(step.id)) {
    warnedMissingVoiceTextStepIds.add(step.id);
    console.warn(`[onboarding] Step "${step.id}" is missing valid voiceText/speechText. Falling back to title + content.`);
  }

  return `${resolveText(step.titleKey)}. ${resolveText(step.messageKey)}`.trim();
}
