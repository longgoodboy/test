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
    beforeStep: "openMobileMenu",
    id: "quiz-nav",
    messageKey: "onboarding.quizNavMessage",
    mobileTarget: '[data-onboarding="nav-quiz"]',
    route: "/quiz",
    target: '[data-onboarding="nav-quiz"]',
    titleKey: "onboarding.quizNavTitle",
  },
  {
    id: "pomodoro",
    messageKey: "onboarding.pomodoroMessage",
    optional: true,
    route: "/quiz",
    target: '[data-onboarding="pomodoro-entry"]',
    titleKey: "onboarding.pomodoroTitle",
  },
  {
    beforeStep: "openMobileMenu",
    id: "coins",
    messageKey: "onboarding.coinsMessage",
    mobileTarget: '[data-onboarding="mobile-coins"]',
    route: HOME_ROUTE,
    target: '[data-onboarding="header-coins"]',
    titleKey: "onboarding.coinsTitle",
  },
  {
    beforeStep: "openMobileMenu",
    id: "shop",
    messageKey: "onboarding.shopMessage",
    mobileTarget: '[data-onboarding="nav-shop"]',
    route: "/buddy-3d",
    target: '[data-onboarding="nav-shop"]',
    titleKey: "onboarding.shopTitle",
  },
  {
    beforeStep: "openMobileMenu",
    id: "buddy-room",
    messageKey: "onboarding.buddyRoomMessage",
    mobileTarget: '[data-onboarding="nav-buddy-room"]',
    route: "/buddy-room",
    target: '[data-onboarding="nav-buddy-room"]',
    titleKey: "onboarding.buddyRoomTitle",
  },
  {
    id: "mini-quiz",
    messageKey: "onboarding.miniQuizMessage",
    optional: true,
    route: "/buddy-room",
    target: '[data-onboarding="buddy-mini-quiz-action"]',
    titleKey: "onboarding.miniQuizTitle",
  },
  {
    beforeStep: "openMobileMenu",
    id: "progress",
    messageKey: "onboarding.progressMessage",
    mobileTarget: '[data-onboarding="nav-progress"]',
    route: "/progress",
    target: '[data-onboarding="nav-progress"]',
    titleKey: "onboarding.progressTitle",
  },
  {
    id: "profile-settings",
    messageKey: "onboarding.profileMessage",
    route: "/profile",
    target: '[data-onboarding="profile-settings"]',
    titleKey: "onboarding.profileTitle",
  },
  {
    id: "mobile-menu",
    messageKey: "onboarding.mobileMenuMessage",
    optional: true,
    route: HOME_ROUTE,
    target: '[data-onboarding="mobile-menu"]',
    titleKey: "onboarding.mobileMenuTitle",
  },
  {
    id: "mission",
    messageKey: "onboarding.missionMessage",
    missionKey: "onboarding.missionGoal",
    placement: "center",
    route: HOME_ROUTE,
    titleKey: "onboarding.missionTitle",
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
    beforeStep: "openMobileMenu",
    id: "guest-shop-nav",
    messageKey: "onboarding.guestShopNavMessage",
    mobileTarget: '[data-onboarding="nav-shop"]',
    route: "/buddy-3d",
    target: '[data-onboarding="nav-shop"]',
    titleKey: "onboarding.guestShopNavTitle",
  },
  {
    id: "guest-shop-preview",
    messageKey: "onboarding.guestShopPreviewMessage",
    route: "/buddy-3d",
    target: '[data-onboarding="shop-page"]',
    titleKey: "onboarding.guestShopPreviewTitle",
  },
  {
    beforeStep: "openMobileMenu",
    id: "guest-buddy-room-nav",
    messageKey: "onboarding.guestBuddyRoomNavMessage",
    mobileTarget: '[data-onboarding="nav-buddy-room"]',
    route: "/buddy-room",
    target: '[data-onboarding="nav-buddy-room"]',
    titleKey: "onboarding.guestBuddyRoomNavTitle",
  },
  {
    id: "guest-buddy-room",
    messageKey: "onboarding.guestBuddyRoomMessage",
    route: "/buddy-room",
    target: '[data-onboarding="buddy-room-page"]',
    titleKey: "onboarding.guestBuddyRoomTitle",
  },
  {
    id: "guest-profile",
    messageKey: "onboarding.guestProfileMessage",
    route: "/profile",
    target: '[data-onboarding="profile-settings"]',
    titleKey: "onboarding.guestProfileTitle",
  },
  {
    id: "guest-finish",
    messageKey: "onboarding.guestFinishMessage",
    placement: "center",
    route: HOME_ROUTE,
    titleKey: "onboarding.guestFinishTitle",
  },
];

export function getOnboardingSteps(audience: OnboardingAudience) {
  return audience === "guest" ? guestOnboardingSteps : authenticatedOnboardingSteps;
}
