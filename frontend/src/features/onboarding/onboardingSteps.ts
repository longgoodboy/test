export type OnboardingStep = {
  beforeStep?: "openMobileMenu";
  id: string;
  messageKey: string;
  mobileTarget?: string;
  missionKey?: string;
  optional?: boolean;
  placement?: "top" | "bottom" | "center";
  route?: string;
  target?: string;
  waitMs?: number;
  titleKey: string;
};

export const HOME_ROUTE = "/dashboard";

export type OnboardingAudience = "authenticated" | "guest";

const authenticatedOnboardingSteps: OnboardingStep[] = [
  {
    id: "welcome",
    messageKey: "onboarding.welcomeMessage",
    placement: "center",
    route: HOME_ROUTE,
    titleKey: "onboarding.welcomeTitle",
  },
  {
    id: "quiz",
    messageKey: "onboarding.quizMessage",
    route: HOME_ROUTE,
    target: '[data-onboarding="home-start-quiz"]',
    titleKey: "onboarding.quizTitle",
  },
  {
    id: "quiz-session",
    messageKey: "onboarding.quizSessionMessage",
    route: "/quiz",
    target: '[data-onboarding="quiz-action"]',
    titleKey: "onboarding.quizSessionTitle",
  },
  {
    id: "pomodoro",
    messageKey: "onboarding.pomodoroMessage",
    optional: true,
    route: "/quiz",
    target: '[data-onboarding="pomodoro-entry"]',
    waitMs: 9000,
    titleKey: "onboarding.pomodoroTitle",
  },
  {
    id: "coins",
    messageKey: "onboarding.coinsMessage",
    mobileTarget: '[data-onboarding="mobile-coins"]',
    route: HOME_ROUTE,
    target: '[data-onboarding="header-coins"]',
    titleKey: "onboarding.coinsTitle",
  },
  {
    beforeStep: "openMobileMenu",
    id: "store-buddy-room",
    messageKey: "onboarding.storeBuddyRoomMessage",
    mobileTarget: '[data-onboarding="nav-buddy-room"]',
    route: "/buddy-room",
    target: '[data-onboarding="nav-buddy-room"]',
    titleKey: "onboarding.storeBuddyRoomTitle",
  },
  {
    id: "tutor",
    messageKey: "onboarding.tutorMessage",
    placement: "center",
    route: HOME_ROUTE,
    titleKey: "onboarding.tutorTitle",
  },
];

const guestOnboardingSteps: OnboardingStep[] = [
  {
    id: "guest-welcome",
    messageKey: "onboarding.guestWelcomeMessage",
    placement: "center",
    route: HOME_ROUTE,
    titleKey: "onboarding.guestWelcomeTitle",
  },
  {
    id: "guest-dashboard",
    messageKey: "onboarding.guestDashboardMessage",
    route: HOME_ROUTE,
    target: '[data-onboarding="buddy-room-entry"]',
    titleKey: "onboarding.guestDashboardTitle",
  },
  {
    id: "guest-quiz",
    messageKey: "onboarding.guestQuizMessage",
    route: "/quiz",
    target: '[data-onboarding="quiz-lobby"]',
    titleKey: "onboarding.guestQuizTitle",
  },
  {
    beforeStep: "openMobileMenu",
    id: "guest-store-room",
    messageKey: "onboarding.guestStoreRoomMessage",
    mobileTarget: '[data-onboarding="nav-buddy-room"]',
    route: "/buddy-room",
    target: '[data-onboarding="nav-buddy-room"]',
    titleKey: "onboarding.guestStoreRoomTitle",
  },
  {
    id: "guest-coins",
    messageKey: "onboarding.guestCoinsMessage",
    mobileTarget: '[data-onboarding="mobile-coins"]',
    route: HOME_ROUTE,
    target: '[data-onboarding="header-coins"]',
    titleKey: "onboarding.guestCoinsTitle",
  },
  {
    id: "guest-profile",
    messageKey: "onboarding.guestProfileMessage",
    route: "/profile",
    target: '[data-onboarding="profile-settings"]',
    titleKey: "onboarding.guestProfileTitle",
  },
  {
    id: "guest-tutor",
    messageKey: "onboarding.guestTutorMessage",
    placement: "center",
    route: HOME_ROUTE,
    titleKey: "onboarding.guestTutorTitle",
  },
];

export function getOnboardingSteps(audience: OnboardingAudience) {
  return audience === "guest" ? guestOnboardingSteps : authenticatedOnboardingSteps;
}
