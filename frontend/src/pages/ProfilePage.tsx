import { isAxiosError } from "axios";
import { BookOpen, Clock3, Crown, GraduationCap, Lock, LogOut, RefreshCcw, ShieldCheck, Sparkles, Ticket, Upload, UserPlus, UserRound } from "lucide-react";
import { type ChangeEvent, FormEvent, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { UserAvatar } from "../components/UserAvatar";
import { useOnboarding } from "../features/onboarding";
import { UnlockCelebrationModal } from "../features/notifications/UnlockCelebrationModal";
import { useUserStats } from "../features/user-stats/UserStatsProvider";
import { resendVerificationOtpWithApi } from "../services/authApi";
import { emitStreakFreezePurchasedNotification, purchaseStreakFreeze, updateStreakSettings } from "../services/streakApi";

const RESEND_COOLDOWN_SECONDS = 60;

function maskEmail(email: string) {
  const [local, domain] = email.split("@");
  if (!local || !domain) return email;
  return `${local.slice(0, 2)}${"*".repeat(Math.max(2, local.length - 2))}@${domain}`;
}

function normalizeAccuracyPercent(value: number | null | undefined) {
  if (!Number.isFinite(value)) return 0;
  const safeValue = Number(value);
  const percentValue = safeValue > 0 && safeValue <= 1 ? safeValue * 100 : safeValue;
  return Math.max(0, Math.min(100, Math.round(percentValue)));
}

export function ProfilePage() {
  const { t, i18n } = useTranslation();
  const { user, mode, register, verifyEmail, updateProfile, uploadAvatar, logout } = useAuth();
  const { applyStatsSnapshot, stats: liveStats } = useUserStats();
  const { startReplayOnboarding } = useOnboarding();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");
  const [toastMessage, setToastMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [isUpdatingStreak, setIsUpdatingStreak] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [displayNameInput, setDisplayNameInput] = useState("");
  const [upgradeVerification, setUpgradeVerification] = useState<{
    email: string;
    verificationSessionId: string;
  } | null>(null);
  const [celebration, setCelebration] = useState<null | { cost: number; itemName: string }>(null);
  const isGuest = mode === "guest";

  const capabilities = useMemo(() => {
    const value = t(`profile.capabilities.${user?.role}`, { returnObjects: true });
    return Array.isArray(value) ? value : [];
  }, [t, user?.role]);

  const nextNameChangeLabel = useMemo(() => {
    if (!user?.nextDisplayNameChangeAt) return "";
    const date = new Date(user.nextDisplayNameChangeAt);
    if (Number.isNaN(date.getTime())) return "";
    return new Intl.DateTimeFormat(i18n.language.startsWith("en") ? "en-US" : "vi-VN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    }).format(date);
  }, [i18n.language, user?.nextDisplayNameChangeAt]);

  const nextNameChangeDays = useMemo(() => {
    if (typeof user?.displayNameCooldownDaysRemaining === "number" && user.displayNameCooldownDaysRemaining > 0) {
      return user.displayNameCooldownDaysRemaining;
    }
    if (!user?.nextDisplayNameChangeAt) return 0;
    const target = new Date(user.nextDisplayNameChangeAt).getTime();
    if (Number.isNaN(target)) return 0;
    const diff = target - Date.now();
    if (diff <= 0) return 0;
    return Math.max(1, Math.ceil(diff / (1000 * 60 * 60 * 24)));
  }, [user?.nextDisplayNameChangeAt]);

  const nextNameChangeMessage = useMemo(() => {
    if (nextNameChangeDays <= 0) {
      return t("profile.nextNameChange", { date: nextNameChangeLabel || "--/--/----" });
    }
    if (i18n.language.startsWith("en")) {
      return `You can change your name again in ${nextNameChangeDays} days.`;
    }
    return `Bạn có thể đổi tên lại sau ${nextNameChangeDays} ngày.`;
  }, [i18n.language, nextNameChangeDays, nextNameChangeLabel, t]);
  const studyTimeLabel = i18n.language.startsWith("en") ? "Study time" : "Thời gian";
  const quizLabel = i18n.language.startsWith("en") ? "Quiz" : "Quiz";
  const accuracyLabel = i18n.language.startsWith("en") ? "Accuracy" : "Độ chính xác";
  const viewDetailsLabel = i18n.language.startsWith("en") ? "View details" : "Xem chi tiết";
  const profileEditTitle = i18n.language.startsWith("en") ? "Profile personalization" : "Cá nhân hóa hồ sơ";
  const profileEditHint = i18n.language.startsWith("en") ? "Rename once every 7 days." : "Đổi tên mỗi 7 ngày.";
  const displayNameReadyLabel = i18n.language.startsWith("en") ? "You can rename now." : "Bạn có thể đổi tên ngay.";
  const streakTitle = i18n.language.startsWith("en") ? "Protect streak" : "Bảo vệ chuỗi";
  const streakSubtitle = i18n.language.startsWith("en") ? "Choose a streak protection milestone." : "Chọn mốc bảo vệ chuỗi học.";
  const shieldLabel = i18n.language.startsWith("en") ? "Shield" : "Khiên";
  const shieldHint = i18n.language.startsWith("en") ? "Up to 2 shields" : "Tối đa 2 khiên";
  const buyShieldLabel = i18n.language.startsWith("en") ? "Buy shield" : "Mua khiên";
  const autoProtectLabel = i18n.language.startsWith("en") ? "Auto" : "Tự động";
  const autoProtectHint = i18n.language.startsWith("en") ? "Protects one missed day" : "Bảo vệ khi nghỉ 1 ngày";
  const turnOffAutoLabel = i18n.language.startsWith("en") ? "Turn off auto" : "Tắt tự động";

  const compactStudyReadyTitle = i18n.language.startsWith("en") ? "Ready to learn" : "Sẵn sàng học";
  const compactProfileEditTitle = i18n.language.startsWith("en") ? "Profile setup" : "Cá nhân hóa";
  const compactStreakTitle = i18n.language.startsWith("en") ? "Protect streak" : "Bảo vệ chuỗi";
  const compactProfileEditHint = i18n.language.startsWith("en") ? "Rename once every 7 days." : "Đổi tên mỗi 7 ngày.";
  const compactDisplayNameReadyLabel = i18n.language.startsWith("en") ? "You can rename now." : "Bạn có thể đổi tên ngay.";
  const compactStreakSubtitle = i18n.language.startsWith("en") ? "Choose a streak protection milestone." : "Chọn mốc bảo vệ chuỗi học.";
  const compactStudyTimeLabel = i18n.language.startsWith("en") ? "Study time" : "Thời gian";
  const compactAccuracyLabel = i18n.language.startsWith("en") ? "Accuracy" : "Độ chính xác";
  const compactViewDetailsLabel = i18n.language.startsWith("en") ? "View details" : "Xem chi tiết";

  function getErrorMessage(errorValue: unknown) {
    if (isAxiosError(errorValue)) {
      const messageValue = errorValue.response?.data?.message;
      if (typeof messageValue === "string") {
        return messageValue;
      }
      const detail = errorValue.response?.data?.detail;
      if (typeof detail === "string") {
        return detail;
      }
    }
    return t("profile.errors.createAccountFailed");
  }

  useEffect(() => {
    setDisplayNameInput(user?.name ?? "");
  }, [user?.name]);

  useEffect(() => {
    if (!toastMessage) return undefined;
    const timer = window.setTimeout(() => setToastMessage(""), 2400);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = window.setTimeout(() => setCooldown((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  if (!user) {
    return null;
  }

  async function handleUpgrade(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setToastMessage("");
    setIsSubmitting(true);
    try {
      const result = await register(email, password);
      if (result?.verification_required) {
        setUpgradeVerification({
          email: result.email,
          verificationSessionId: result.verification_session_id,
        });
        setOtp("");
        setPassword("");
        setCooldown(RESEND_COOLDOWN_SECONDS);
        setToastMessage(t("profile.messages.upgradeOtpSent"));
        return;
      }
      setToastMessage(t("profile.messages.upgradeSuccess"));
    } catch (nextError) {
      setError(getErrorMessage(nextError));
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleVerifyUpgrade(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!upgradeVerification || otp.length !== 6 || isVerifying) return;
    setError("");
    setToastMessage("");
    setIsVerifying(true);
    try {
      await verifyEmail(upgradeVerification.verificationSessionId, otp);
      setUpgradeVerification(null);
      setOtp("");
      setToastMessage(t("profile.messages.verifySuccess"));
      navigate("/profile", { replace: true });
    } catch (nextError) {
      setError(getErrorMessage(nextError));
    } finally {
      setIsVerifying(false);
    }
  }

  async function handleResendUpgradeOtp() {
    if (!upgradeVerification || cooldown > 0 || isResending) return;
    setError("");
    setToastMessage("");
    setIsResending(true);
    try {
      const result = await resendVerificationOtpWithApi(upgradeVerification.verificationSessionId);
      setUpgradeVerification({
        email: result.email,
        verificationSessionId: result.verification_session_id,
      });
      setOtp("");
      setCooldown(RESEND_COOLDOWN_SECONDS);
      setToastMessage(t("profile.messages.resendSuccess"));
    } catch (nextError) {
      setError(getErrorMessage(nextError));
    } finally {
      setIsResending(false);
    }
  }

  function handleLogout() {
    logout();
    navigate("/auth", { replace: true });
  }

  const profileStats = liveStats ?? {
    studyTime: "0h 0m",
    quizCompleted: 0,
    accuracy: 0,
    streakGoal: 7,
    streakFreezes: 0,
    streakFreezeNextCost: 200,
    streakFreezeAutoApply: true,
  };
  const profileAccuracy = normalizeAccuracyPercent(profileStats.accuracy);
  const streakGoal = profileStats.streakGoal ?? 7;
  const streakFreezes = profileStats.streakFreezes ?? 0;
  const streakFreezeNextCost = profileStats.streakFreezeNextCost ?? 200;
  const streakFreezeAutoApply = profileStats.streakFreezeAutoApply ?? true;

  async function handleStreakGoalChange(goalDays: number) {
    if (isUpdatingStreak) return;
    setIsUpdatingStreak(true);
    setError("");
    setToastMessage("");
    try {
      const nextStats = await updateStreakSettings({ goalDays });
      applyStatsSnapshot(nextStats);
      setToastMessage(t("profile.streak.updated"));
    } catch (nextError) {
      setError(getErrorMessage(nextError));
    } finally {
      setIsUpdatingStreak(false);
    }
  }

  async function handleToggleFreezeAutoApply() {
    if (isUpdatingStreak) return;
    setIsUpdatingStreak(true);
    setError("");
    setToastMessage("");
    try {
      const nextStats = await updateStreakSettings({ autoApplyFreeze: !streakFreezeAutoApply });
      applyStatsSnapshot(nextStats);
      setToastMessage(t("profile.streak.updated"));
    } catch (nextError) {
      setError(getErrorMessage(nextError));
    } finally {
      setIsUpdatingStreak(false);
    }
  }

  async function handleBuyFreeze() {
    if (isUpdatingStreak) return;
    setIsUpdatingStreak(true);
    setError("");
    setToastMessage("");
    try {
      const nextStats = await purchaseStreakFreeze();
      applyStatsSnapshot(nextStats);
      setToastMessage(t("profile.streak.freezePurchased"));
      setCelebration({
        cost: streakFreezeNextCost,
        itemName: t("profile.streak.freezeInventory"),
      });
      emitStreakFreezePurchasedNotification({ cost: streakFreezeNextCost, userId: user?.id });
    } catch (nextError) {
      setError(getErrorMessage(nextError));
    } finally {
      setIsUpdatingStreak(false);
    }
  }

  const normalizedDisplayName = displayNameInput.trim().replace(/\s+/g, " ");
  const nameChanged = normalizedDisplayName !== user.name;
  const canChangeDisplayNameNow = user.canChangeDisplayName ?? true;
  const invalidDisplayName = nameChanged && (normalizedDisplayName.length < 2 || normalizedDisplayName.length > 32);
  const canSaveProfile = !isSavingProfile && nameChanged && canChangeDisplayNameNow && !invalidDisplayName;

  async function handleSaveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSaveProfile) return;
    setError("");
    setToastMessage("");
    setIsSavingProfile(true);
    try {
      await updateProfile({ displayName: normalizedDisplayName });
      setToastMessage(t("profile.messages.profileUpdated"));
    } catch (nextError) {
      setError(getErrorMessage(nextError));
    } finally {
      setIsSavingProfile(false);
    }
  }

  async function handleAvatarFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || isUploadingAvatar) return;
    setError("");
    setToastMessage("");
    setIsUploadingAvatar(true);
    try {
      await uploadAvatar(file);
      setToastMessage(t("profile.messages.profileUpdated"));
    } catch (nextError) {
      setError(getErrorMessage(nextError));
    } finally {
      setIsUploadingAvatar(false);
    }
  }

  return (
    <div className="mx-auto max-w-[1320px] space-y-4 pb-4 lg:space-y-5 xl:flex xl:min-h-[calc(100dvh-8.3rem)] xl:flex-col">
      {toastMessage ? (
        <div className="pointer-events-none fixed right-4 top-20 z-50 rounded-2xl border border-emerald-300/60 bg-emerald-100/92 px-4 py-3 text-sm font-bold text-emerald-700 shadow-lg dark:border-emerald-500/30 dark:bg-emerald-500/18 dark:text-emerald-100">
          {toastMessage}
        </div>
      ) : null}

      <UnlockCelebrationModal
        cost={celebration?.cost ?? 0}
        itemKind="streak_freeze"
        itemName={celebration?.itemName ?? t("profile.streak.freezeInventory")}
        onClose={() => setCelebration(null)}
        open={Boolean(celebration)}
        targetUrl="/profile"
      />

      {error ? <p className="rounded-2xl border border-rose-300/60 bg-rose-100/70 px-4 py-3 text-sm font-bold text-rose-700">{error}</p> : null}

      {isGuest && upgradeVerification ? (
        <section className="app-card p-5 sm:p-6">
          <form className="soft-panel space-y-4 rounded-[1.5rem] p-5" onSubmit={handleVerifyUpgrade}>
            <div className="surface-accent grid h-12 w-12 place-items-center rounded-2xl text-primary-foreground dark:text-violet-100">
              <ShieldCheck size={24} />
            </div>
            <div>
              <p className="text-sm font-black uppercase tracking-[0.16em] text-muted-foreground">{t("profile.verifyEmail")}</p>
              <h2 className="mt-2 text-2xl font-black">{t("profile.enterOtp")}</h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">{t("profile.otpSent", { email: maskEmail(upgradeVerification.email) })}</p>
            </div>
            <input
              autoComplete="one-time-code"
              className="w-full rounded-2xl border border-input bg-background px-4 py-3 text-center text-2xl font-black tracking-[0.45em] text-foreground outline-none placeholder:text-muted-foreground"
              inputMode="numeric"
              maxLength={6}
              onChange={(event) => {
                setOtp(event.target.value.replace(/\D/g, "").slice(0, 6));
                setError("");
              }}
              pattern="[0-9]{6}"
              placeholder="000000"
              value={otp}
            />
            <button className="primary-button w-full justify-center" disabled={otp.length !== 6 || isVerifying} type="submit">
              <ShieldCheck size={18} />
              {isVerifying ? t("profile.verifying") : t("profile.confirmOtp")}
            </button>
            <button className="secondary-button w-full justify-center" disabled={cooldown > 0 || isResending} onClick={handleResendUpgradeOtp} type="button">
              <RefreshCcw size={18} />
              {isResending ? t("profile.resending") : cooldown > 0 ? t("profile.resendAfter", { seconds: cooldown }) : t("profile.resendCode")}
            </button>
          </form>
        </section>
      ) : null}

      {isGuest && !upgradeVerification ? (
        <section className="app-card p-5 sm:p-6">
          <form className="soft-panel space-y-4 rounded-[1.5rem] p-5" onSubmit={handleUpgrade}>
            <div className="surface-accent grid h-12 w-12 place-items-center rounded-2xl text-primary-foreground dark:text-violet-100">
              <Ticket size={24} />
            </div>
            <div>
              <p className="text-sm font-black uppercase tracking-[0.16em] text-muted-foreground">{t("profile.upgradeGuestPass")}</p>
              <h2 className="mt-2 text-2xl font-black">{t("profile.unlockRealProfile")}</h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">{t("profile.upgradeDescription")}</p>
            </div>
            <input
              className="w-full rounded-2xl border border-input bg-background px-4 py-3 font-semibold text-foreground outline-none placeholder:text-muted-foreground"
              onChange={(event) => setEmail(event.target.value)}
              placeholder="email@buddystudy.vn"
              required
              type="email"
              value={email}
            />
            <input
              className="w-full rounded-2xl border border-input bg-background px-4 py-3 font-semibold text-foreground outline-none placeholder:text-muted-foreground"
              minLength={8}
              onChange={(event) => setPassword(event.target.value)}
              placeholder={t("profile.passwordPlaceholder")}
              required
              type="password"
              value={password}
            />
            <button className="primary-button w-full justify-center" disabled={isSubmitting} type="submit">
              <UserPlus size={18} />
              {isSubmitting ? t("profile.upgrading") : t("profile.upgradeAccount")}
            </button>
          </form>
        </section>
      ) : null}

      {!isGuest ? (
        <div className="space-y-4 lg:space-y-5">
          <section className="profile-hero-surface overflow-hidden rounded-[1.6rem]">
            <div className="relative min-h-[184px] overflow-visible p-5 pt-6 sm:p-6 sm:pt-7 lg:p-7 lg:pt-8">
              <div className="relative flex h-full flex-col justify-between gap-5 lg:flex-row lg:items-center lg:gap-6">
                <div className="flex min-w-0 flex-col gap-4 min-[420px]:flex-row min-[420px]:items-center sm:gap-5">
                  <div className="relative shrink-0">
                    <UserAvatar
                      avatar={user.avatar}
                      avatarUrl={user.avatarUrl}
                      className="profile-avatar-shell grid h-[96px] w-[96px] place-items-center rounded-[2rem] text-3xl font-black text-foreground sm:h-[108px] sm:w-[108px] lg:h-[116px] lg:w-[116px]"
                      name={user.name}
                    />
                  </div>

                  <div className="min-w-0">
                    <p className="text-xs font-black uppercase tracking-[0.2em] text-violet-100/72">{t("profile.studyProfile")}</p>
                    <h1 className="mt-2 break-words pr-2 text-[2rem] font-black leading-[1.05] tracking-tight text-white sm:text-[2.4rem] lg:text-[2.7rem]">{user.name}</h1>
                    <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/8 px-4 py-2 text-sm font-black text-violet-50 shadow-[0_10px_30px_rgba(15,23,42,0.16)] backdrop-blur-md" data-profile-role-badge="true">
                      <ShieldCheck size={16} />
                      {t(`roles.${user.role}`)}
                    </div>
                    <p className="mt-3 max-w-2xl text-sm font-semibold leading-6 text-slate-200/88 sm:text-[15px]">{t("profile.memberStatus")}</p>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <div className="grid auto-rows-[minmax(min-content,auto)] gap-4 xl:grid-cols-[minmax(300px,0.92fr)_minmax(460px,1.18fr)] 2xl:grid-cols-[minmax(260px,0.9fr)_minmax(480px,1.6fr)_minmax(340px,1.1fr)] 2xl:items-stretch">
            <section className="min-w-0 w-full app-card p-4 sm:p-5 xl:col-start-1 xl:row-start-1">
              <div className="profile-panel flex h-full min-h-[200px] flex-col rounded-[1.6rem] p-4 sm:p-5">
                <div className="flex items-start gap-4">
                  <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-emerald-500/12 text-emerald-400">
                    <GraduationCap size={20} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-black uppercase tracking-[0.18em] text-muted-foreground">{t("profile.studyProfile")}</p>
                    <h2 className="mt-2 text-[1.7rem] font-black leading-tight text-foreground sm:text-[1.9rem]">{compactStudyReadyTitle}</h2>
                  </div>
                </div>

                <div className="mt-4 space-y-3 text-sm font-semibold text-muted-foreground">
                  <div className="flex items-center gap-3">
                    <div className="profile-subpanel grid h-9 w-9 place-items-center rounded-xl text-foreground">
                      <Clock3 size={16} />
                    </div>
                    <span>{compactStudyTimeLabel}: {profileStats.studyTime}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="profile-subpanel grid h-9 w-9 place-items-center rounded-xl text-foreground">
                      <BookOpen size={16} />
                    </div>
                    <span>{quizLabel}: {profileStats.quizCompleted}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="profile-subpanel grid h-9 w-9 place-items-center rounded-xl text-foreground">
                      <RefreshCcw size={16} />
                    </div>
                    <span>{compactAccuracyLabel}: {profileAccuracy}%</span>
                  </div>
                </div>

                <div className="mt-5 pt-1">
                  <button className="secondary-button h-10 justify-center px-4 py-0 text-sm" onClick={() => navigate("/progress")} type="button">
                    <Sparkles size={18} />
                    {compactViewDetailsLabel}
                  </button>
                </div>
              </div>
            </section>

            <form className="min-w-0 w-full app-card p-4 sm:p-5 xl:col-start-2 xl:row-span-2 2xl:row-span-1" onSubmit={handleSaveProfile}>
              <div className="profile-panel h-full min-h-[200px] rounded-[1.6rem] p-4 sm:p-5">
                <div className="grid gap-4 2xl:grid-cols-[minmax(0,1fr)_auto] 2xl:items-start">
                  <div className="min-w-0">
                    <p className="text-xs font-black uppercase tracking-[0.18em] text-muted-foreground">{t("profile.personalization")}</p>
                    <h2 className="mt-2 text-xl font-black text-foreground sm:text-2xl">{profileEditTitle}</h2>
                    <p className="mt-2 text-sm font-semibold text-muted-foreground">{profileEditHint}</p>
                  </div>

                  <div className="profile-subpanel flex w-full flex-col items-start gap-3 rounded-[1.2rem] px-3 py-2.5 sm:flex-row sm:items-center 2xl:w-auto">
                    <UserAvatar
                      avatar={user.avatar}
                      avatarUrl={user.avatarUrl}
                      className="grid h-[68px] w-[68px] shrink-0 place-items-center overflow-hidden rounded-[1.15rem] bg-card text-2xl font-black text-foreground ring-1 ring-white/10 sm:h-[72px] sm:w-[72px]"
                      name={normalizedDisplayName || user.name}
                    />
                    <div className="min-w-0 w-full flex-1 sm:w-auto 2xl:w-[172px]">
                      <label className="secondary-button inline-flex h-10 cursor-pointer justify-center px-4 py-0 text-sm">
                        <Upload size={18} />
                        {isUploadingAvatar ? t("profile.uploadingAvatar") : t("profile.uploadAvatar")}
                        <input accept="image/png,image/jpeg,image/webp,image/gif" className="sr-only" disabled={isUploadingAvatar} onChange={handleAvatarFileChange} type="file" />
                      </label>
                      <p className="mt-2 text-xs font-semibold leading-5 text-muted-foreground">{t("profile.avatarUploadHint")}</p>
                    </div>
                  </div>
                </div>

                <div className="mt-4 space-y-2">
                  <label className="text-xs font-black uppercase tracking-[0.16em] text-muted-foreground" htmlFor="profile-display-name">
                    {t("profile.displayNameLabel")}
                  </label>
                  <div className="relative">
                    <input
                      className="w-full rounded-2xl border border-input bg-background px-4 py-3 pr-11 font-semibold text-foreground outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:border-amber-400/18 disabled:bg-slate-900/70 disabled:text-slate-400 disabled:opacity-100"
                      disabled={!canChangeDisplayNameNow}
                      id="profile-display-name"
                      maxLength={32}
                      onChange={(event) => setDisplayNameInput(event.target.value)}
                      placeholder={t("profile.displayNamePlaceholder")}
                      readOnly={!canChangeDisplayNameNow}
                      value={displayNameInput}
                    />
                    {!canChangeDisplayNameNow ? (
                      <div className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-amber-300/80">
                        <Lock size={16} />
                      </div>
                    ) : null}
                  </div>

                  {invalidDisplayName ? (
                    <p className="text-sm font-semibold text-rose-600 dark:text-rose-300">{t("profile.errors.displayNameLength")}</p>
                  ) : null}

                  {!canChangeDisplayNameNow ? (
                    <div className="rounded-2xl border border-amber-400/20 bg-amber-500/10 px-4 py-3 text-sm font-semibold text-amber-200">
                      {nextNameChangeMessage}
                    </div>
                  ) : (
                    <p className="text-sm font-semibold text-muted-foreground">{displayNameReadyLabel}</p>
                  )}
                </div>

                <div className="mt-4">
                  <button className="primary-button h-10 justify-center px-4 py-0 text-sm" disabled={!canSaveProfile} type="submit">
                    {isSavingProfile ? t("profile.savingProfile") : t("profile.saveProfile")}
                  </button>
                </div>
              </div>
            </form>

            <section className="min-w-0 w-full app-card p-4 sm:p-5 xl:col-start-1 xl:row-start-2 2xl:col-start-3 2xl:row-start-1">
              <div className="profile-panel h-full min-h-[200px] rounded-[1.6rem] p-4 sm:p-5">
                <div className="grid gap-4 2xl:grid-cols-[minmax(0,1fr)_172px] 2xl:items-start">
                  <div className="min-w-0">
                    <p className="text-xs font-black uppercase tracking-[0.18em] text-muted-foreground">{t("profile.streak.title")}</p>
                    <h2 className="mt-2 text-[1.7rem] font-black leading-tight text-foreground sm:text-[1.9rem]">{compactStreakTitle}</h2>
                    <p className="mt-2 text-sm font-semibold text-muted-foreground">{compactStreakSubtitle}</p>
                  </div>

                  <div className="profile-subpanel rounded-[1.2rem] px-3 py-3">
                    <label className="text-[11px] font-black uppercase tracking-[0.16em] text-muted-foreground" htmlFor="profile-streak-goal">
                      {i18n.language.startsWith("en") ? "Milestone" : "Mốc chuỗi"}
                    </label>
                    <select
                      className="mt-2 h-11 w-full rounded-2xl border border-border/70 bg-background/80 px-3 text-sm font-bold text-foreground outline-none"
                      disabled={isUpdatingStreak}
                      id="profile-streak-goal"
                      onChange={(event) => void handleStreakGoalChange(Number(event.target.value))}
                      value={streakGoal}
                    >
                      {[3, 7, 14, 30].map((goal) => (
                        <option key={goal} value={goal}>
                          {t("profile.streak.goalDays", { count: goal })}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="mt-4 grid gap-3 sm:grid-cols-2 sm:items-stretch">
                  <div className="profile-subpanel relative isolate flex h-full flex-col overflow-hidden rounded-[1.4rem] p-4">
                    <p className="text-xs font-black uppercase tracking-[0.14em] text-muted-foreground">{shieldLabel}</p>
                    <p className="mt-2 text-2xl font-black text-foreground">{streakFreezes}</p>
                    <p className="mt-1 text-sm font-semibold text-muted-foreground">{shieldHint}</p>
                    <button
                      className="secondary-button relative z-10 mt-4 h-10 justify-center self-start overflow-hidden px-4 py-0 text-sm [transform:translateZ(0)] focus:outline-none focus-visible:outline-none focus-visible:ring-0 sm:mt-auto"
                      disabled={isUpdatingStreak || streakFreezes >= 2}
                      onClick={() => void handleBuyFreeze()}
                      type="button"
                    >
                      {buyShieldLabel}
                    </button>
                  </div>

                  <div className="profile-subpanel relative isolate flex h-full flex-col overflow-hidden rounded-[1.4rem] p-4">
                    <p className="text-xs font-black uppercase tracking-[0.14em] text-muted-foreground">{autoProtectLabel}</p>
                    <p className="mt-2 text-lg font-black text-foreground sm:text-xl">{streakFreezeAutoApply ? t("profile.streak.enabled") : t("profile.streak.disabled")}</p>
                    <p className="mt-1 text-sm font-semibold text-muted-foreground">{autoProtectHint}</p>
                    <button
                      className="secondary-button relative z-10 mt-4 h-10 justify-center self-start overflow-hidden px-4 py-0 text-sm [transform:translateZ(0)] focus:outline-none focus-visible:outline-none focus-visible:ring-0 sm:mt-auto"
                      disabled={isUpdatingStreak}
                      onClick={() => void handleToggleFreezeAutoApply()}
                      type="button"
                    >
                      {streakFreezeAutoApply ? turnOffAutoLabel : t("profile.streak.turnOn")}
                    </button>
                  </div>
                </div>
              </div>
            </section>
          </div>

          <div className="grid auto-rows-[minmax(min-content,auto)] gap-4 md:grid-cols-2 2xl:grid-cols-12 2xl:items-stretch">
            <section className="min-w-0 app-card p-5 sm:p-6 md:col-span-2 2xl:col-span-7">
              <div className="profile-panel h-full min-h-[212px] rounded-[1.6rem] p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-black uppercase tracking-[0.18em] text-muted-foreground">{t("profile.permissions")}</p>
                    <h2 className="mt-2 text-2xl font-black text-foreground">{t("profile.currentPermissions")}</h2>
                  </div>
                  <div className="profile-subpanel inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm font-black text-primary shadow-sm dark:bg-slate-900/72">
                    <ShieldCheck size={16} />
                    {t(`roles.${user.role}`)}
                  </div>
                </div>

                <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {capabilities.map((capability, index) => {
                    const Icon = index === 0 ? GraduationCap : index === 1 ? Sparkles : Crown;
                    return (
                      <div className="profile-subpanel profile-permission-card rounded-[1.35rem] p-4" key={capability}>
                        <div className="flex items-start justify-between gap-3">
                          <div className="grid h-11 w-11 place-items-center rounded-2xl bg-violet-500/14 text-violet-400">
                            <Icon size={20} />
                          </div>
                          <div className="grid h-8 w-8 place-items-center rounded-full bg-background/70 text-muted-foreground">
                            <ShieldCheck size={14} />
                          </div>
                        </div>
                        <p className="mt-4 font-black text-foreground">{capability}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>

            <section className="min-w-0 app-card p-5 sm:p-6 md:col-span-2 2xl:col-span-5" data-onboarding="profile-settings">
              <div className="profile-panel flex h-full min-h-[212px] flex-col gap-4 rounded-[1.6rem] p-5">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-black uppercase tracking-[0.18em] text-muted-foreground">{t("profile.sessionStatus")}</p>
                    <h2 className="mt-2 text-2xl font-black text-foreground">
                      {i18n.language.startsWith("en") ? "Active" : "Đang hoạt động"}
                    </h2>
                  </div>
                  <div className="success-soft grid h-12 w-12 place-items-center rounded-2xl text-emerald-600 dark:text-emerald-200">
                    <UserRound size={24} />
                  </div>
                </div>

                <p className="text-sm font-semibold leading-6 text-muted-foreground">{t("profile.memberStatus")}</p>

                <div className="mt-auto grid gap-3 sm:grid-cols-2">
                  <button className="secondary-button justify-center px-4 py-2.5 text-sm" onClick={startReplayOnboarding} type="button">
                    <Sparkles size={18} />
                    {t("common.viewGuideAgain")}
                  </button>
                  <button className="primary-button justify-center px-4 py-2.5 text-sm" onClick={handleLogout} type="button">
                    <LogOut size={18} />
                    {t("common.logout")}
                  </button>
                </div>
              </div>
            </section>
          </div>
        </div>
      ) : null}
    </div>
  );
}
