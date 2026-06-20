export type OnboardingStep = {
  beforeStep?: "openMobileMenu";
  id: string;
  message: string;
  mobileTarget?: string;
  mission?: string;
  optional?: boolean;
  placement?: "top" | "bottom" | "center";
  route?: string;
  target?: string;
  title: string;
};

export const HOME_ROUTE = "/dashboard";

export type OnboardingAudience = "authenticated" | "guest";

const authenticatedOnboardingSteps: OnboardingStep[] = [
  {
    id: "welcome",
    message: "Chào bạn! Mình sẽ hướng dẫn vòng học chính: Quiz -> Pomodoro -> Xu -> Cửa hàng -> Buddy Room -> Mini quiz -> Thống kê.",
    placement: "center",
    route: HOME_ROUTE,
    title: "Chào mừng đến Buddy Study",
  },
  {
    id: "quiz",
    message: "Bắt đầu từ Dashboard bằng nút này. Đây là lối vào nhanh nhất để vào quiz và mở vòng học đầu tiên.",
    route: HOME_ROUTE,
    target: '[data-onboarding="home-start-quiz"]',
    title: "Ấn vào Làm quiz ngay",
  },
  {
    beforeStep: "openMobileMenu",
    id: "quiz-nav",
    message: "Đây là nút Quiz trong menu bên trái. Khi cần quay lại nhiệm vụ học chính, bạn có thể vào từ đây ở mọi trang.",
    mobileTarget: '[data-onboarding="nav-quiz"]',
    route: "/quiz",
    target: '[data-onboarding="nav-quiz"]',
    title: "Nút Quiz ở menu",
  },
  {
    id: "pomodoro",
    message: "Ngay trong trang Quiz, Pomodoro giúp bạn nghỉ ngắn đúng lúc với Buddy rồi quay lại đúng bài đang làm dở.",
    optional: true,
    route: "/quiz",
    target: '[data-onboarding="pomodoro-entry"]',
    title: "Giữ nhịp bằng Pomodoro",
  },
  {
    beforeStep: "openMobileMenu",
    id: "coins",
    message: "Sau khi học, bạn nhận xu. Xu là phần thưởng kiểu game để dùng cho Buddy và các vật phẩm mở khóa.",
    mobileTarget: '[data-onboarding="mobile-coins"]',
    route: HOME_ROUTE,
    target: '[data-onboarding="header-coins"]',
    title: "Nhận xu sau khi học",
  },
  {
    beforeStep: "openMobileMenu",
    id: "shop",
    message: "Cửa hàng là nơi dùng xu để mở khóa hoặc trang bị model, background và phần thưởng cho Buddy.",
    mobileTarget: '[data-onboarding="nav-shop"]',
    route: "/buddy-3d",
    target: '[data-onboarding="nav-shop"]',
    title: "Dùng xu ở Cửa hàng",
  },
  {
    beforeStep: "openMobileMenu",
    id: "buddy-room",
    message: "Buddy Room là nơi tương tác với companion, nghỉ ngắn và nhận phản hồi. Đây là không gian thưởng sau khi học.",
    mobileTarget: '[data-onboarding="nav-buddy-room"]',
    route: "/buddy-room",
    target: '[data-onboarding="nav-buddy-room"]',
    title: "Vào Buddy Room",
  },
  {
    id: "mini-quiz",
    message: "Mini quiz trong Buddy Room là thử thách nhanh. Khi hoàn thành, Buddy có thể tăng năng lượng, tập trung, niềm vui và nhận thưởng theo logic hiện có.",
    optional: true,
    route: "/buddy-room",
    target: '[data-onboarding="buddy-mini-quiz-action"]',
    title: "Thử mini quiz",
  },
  {
    beforeStep: "openMobileMenu",
    id: "progress",
    message: "Cuối vòng học, vào Thống kê để xem XP, streak, độ chính xác và gợi ý học tiếp theo.",
    mobileTarget: '[data-onboarding="nav-progress"]',
    route: "/progress",
    target: '[data-onboarding="nav-progress"]',
    title: "Xem tiến độ ở Thống kê",
  },
  {
    id: "profile-settings",
    message: "Trong hồ sơ, bạn có thể xem trạng thái tài khoản và bấm Xem lại hướng dẫn bất cứ lúc nào.",
    route: "/profile",
    target: '[data-onboarding="profile-settings"]',
    title: "Xem lại hướng dẫn khi cần",
  },
  {
    id: "mobile-menu",
    message: "Trên điện thoại, dùng nút menu này để mở điều hướng tới Quiz, Cửa hàng, Buddy Room và Thống kê.",
    optional: true,
    route: HOME_ROUTE,
    target: '[data-onboarding="mobile-menu"]',
    title: "Menu trên điện thoại",
  },
  {
    id: "mission",
    message: "Vòng đầu tiên của bạn đã rõ: Quiz -> Pomodoro -> Xu -> Cửa hàng -> Buddy Room -> Mini quiz -> Thống kê.",
    mission: "Hoàn thành quiz đầu tiên",
    placement: "center",
    route: HOME_ROUTE,
    title: "Nhiệm vụ đầu tiên",
  },
];

const guestOnboardingSteps: OnboardingStep[] = [
  {
    id: "guest-welcome",
    message:
      "Chào bạn! Mình sẽ dẫn nhanh một vòng Guest Pass: xem tổng quan, mở menu, ghé Cửa hàng, xem Buddy Room và vào Hồ sơ khi muốn lưu tiến độ.",
    placement: "center",
    route: HOME_ROUTE,
    title: "Chào mừng Guest Pass",
  },
  {
    id: "guest-dashboard",
    message:
      "Dashboard là nơi xem trước vòng học chính và cảm giác gamification của Buddy Study trước khi tạo tài khoản.",
    route: HOME_ROUTE,
    target: '[data-onboarding="buddy-room-entry"]',
    title: "Bắt đầu từ Tổng quan",
  },
  {
    beforeStep: "openMobileMenu",
    id: "guest-shop-nav",
    message:
      "Cửa hàng là nơi xem các model Buddy 3D và background có thể dùng để cá nhân hóa trải nghiệm.",
    mobileTarget: '[data-onboarding="nav-shop"]',
    route: "/buddy-3d",
    target: '[data-onboarding="nav-shop"]',
    title: "Ghé Cửa hàng",
  },
  {
    id: "guest-shop-preview",
    message:
      "Tại đây bạn có thể xem trước danh sách model và background để hình dung cách Buddy Room được cá nhân hóa.",
    route: "/buddy-3d",
    target: '[data-onboarding="shop-page"]',
    title: "Xem mẫu trang trí Buddy",
  },
  {
    beforeStep: "openMobileMenu",
    id: "guest-buddy-room-nav",
    message:
      "Buddy Room là không gian xem Buddy, đổi trạng thái phòng và cảm nhận phần companion trong app.",
    mobileTarget: '[data-onboarding="nav-buddy-room"]',
    route: "/buddy-room",
    target: '[data-onboarding="nav-buddy-room"]',
    title: "Vào Buddy Room",
  },
  {
    id: "guest-buddy-room",
    message:
      "Ở Buddy Room, bạn có thể xem Buddy tương tác trong không gian học tập và thử cảm giác nghỉ ngắn cùng companion.",
    route: "/buddy-room",
    target: '[data-onboarding="buddy-room-page"]',
    title: "Trải nghiệm Buddy",
  },
  {
    id: "guest-profile",
    message:
      "Trong Hồ sơ, bạn có thể xem trạng thái Guest Pass, nâng cấp tài khoản và dùng nút Xem lại hướng dẫn bất cứ lúc nào.",
    route: "/profile",
    target: '[data-onboarding="profile-settings"]',
    title: "Quản lý Guest Pass",
  },
  {
    id: "guest-finish",
    message:
      "Bạn đã nắm các khu vực xem trước chính của Guest Pass. Khi muốn lưu tiến độ học, hãy vào Hồ sơ để tạo tài khoản.",
    placement: "center",
    route: HOME_ROUTE,
    title: "Sẵn sàng khám phá",
  },
];

export function getOnboardingSteps(audience: OnboardingAudience) {
  return audience === "guest" ? guestOnboardingSteps : authenticatedOnboardingSteps;
}
