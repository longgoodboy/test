import { isAxiosError } from "axios";
import { ArrowRight, Cloud, Flame, LockKeyhole, Mail, ShieldCheck, Sparkles, Ticket, UserRound } from "lucide-react";
import { FormEvent, useState } from "react";
import { useTranslation } from "react-i18next";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { AuthInteractiveBackdrop } from "../components/AuthInteractiveBackdrop";
import { StudyBuddyLogo } from "../components/StudyBuddyLogo";
import { ThemeToggle } from "../components/ThemeToggle";
import { saveVerificationSession } from "./VerifyEmailPage";

type AuthMode = "login" | "register";

function getErrorMessage(error: unknown, fallback: string) {
  if (isAxiosError(error)) {
    const message = error.response?.data?.message;
    if (typeof message === "string") return message;
    const detail = error.response?.data?.detail;
    if (typeof detail === "string") return detail;
  }
  if (error instanceof Error) return error.message;
  return fallback;
}

function getRedirectTarget(state: unknown) {
  const from = (state as { from?: unknown } | null)?.from;
  if (typeof from !== "string" || !from.startsWith("/")) return "/dashboard";
  if (from.startsWith("/quiz-result")) return "/quiz";
  return from;
}

export function AuthPage() {
  const { t } = useTranslation();
  const { login, register, continueAsGuest, mode } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [authMode, setAuthMode] = useState<AuthMode>(() => {
    const state = location.state as { authMode?: unknown } | null;
    return state?.authMode === "register" ? "register" : "login";
  });
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const authTabs: { id: AuthMode; label: string }[] = [
    { id: "login", label: t("auth.login") },
    { id: "register", label: t("auth.register") },
  ];
  const authHighlights = [
    {
      description: t("auth.highlights.syncXp.description", { defaultValue: "Lưu XP thật theo từng phiên học." }),
      icon: Cloud,
      title: t("auth.highlights.syncXp.title", { defaultValue: "Đồng bộ XP" }),
      tone: "xp",
    },
    {
      description: t("auth.highlights.keepStreak.description", { defaultValue: "Theo dõi nhịp học liên tục." }),
      icon: Flame,
      title: t("auth.highlights.keepStreak.title", { defaultValue: "Giữ streak" }),
      tone: "streak",
    },
    {
      description: t("auth.highlights.playWithBuddy.description", { defaultValue: "Tương tác cùng Buddy sau mỗi phiên học." }),
      icon: Sparkles,
      title: t("auth.highlights.playWithBuddy.title", { defaultValue: "Chơi với Buddy" }),
      tone: "quiz",
    },
  ];

  if (mode !== "signed_out") {
    return <Navigate replace to={getRedirectTarget(location.state)} />;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);

    try {
      if (authMode === "login") {
        await login(email, password);
      } else {
        const result = await register(email, password);
        if (result && result.verification_required) {
          saveVerificationSession({ email: result.email, verificationSessionId: result.verification_session_id });
          navigate("/verify-email", { replace: true });
          return;
        }
      }
      navigate(getRedirectTarget(location.state), { replace: true });
    } catch (nextError) {
      if (isAxiosError(nextError)) {
        const details = nextError.response?.data?.details;
        if (details?.code === "EMAIL_NOT_VERIFIED" && typeof details.verification_session_id === "string") {
          saveVerificationSession({ email: details.email ?? email, verificationSessionId: details.verification_session_id });
          navigate("/verify-email", { replace: true });
          return;
        }
      }
      setError(getErrorMessage(nextError, t("auth.connectError")));
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleGuest() {
    continueAsGuest();
    navigate(getRedirectTarget(location.state), { replace: true });
  }

  return (
    <main className="auth-shell min-h-screen px-4 py-6 text-foreground sm:px-6 lg:px-10">
      <AuthInteractiveBackdrop />
      <div className="relative z-[1] mx-auto grid min-h-[calc(100vh-3rem)] max-w-6xl items-center gap-8 lg:grid-cols-[0.9fr_1fr]">
        <section className="hidden lg:block">
          <div className="auth-story-panel">
            <div className="flex items-center justify-between gap-4">
              <StudyBuddyLogo />
              <div className="flex items-center gap-3">
                <ThemeToggle />
                <span className="rounded-full bg-muted px-3 py-1 text-xs font-black text-accent">Lv. 12</span>
              </div>
            </div>

            <div className="mt-12">
              <p className="inline-flex items-center gap-2 rounded-full bg-card px-3 py-1 text-sm font-black text-accent shadow-sm">
                <Sparkles size={16} />
                {t("auth.todaySession")}
              </p>
              <h1 className="mt-5 max-w-md text-5xl font-black leading-[1.02] text-foreground">{t("auth.heroTitle")}</h1>
              <p className="mt-4 max-w-md text-base font-semibold leading-7 text-muted-foreground">{t("auth.heroDescription")}</p>
            </div>

            <div className="mt-10 grid grid-cols-3 gap-3">
              {authHighlights.map((item) => {
                const Icon = item.icon;
                return (
                  <div className={`auth-metric auth-metric--${item.tone}`} key={item.title}>
                    <div className="auth-metric-icon">
                      <Icon size={36} strokeWidth={2.6} />
                    </div>
                    <strong>{item.title}</strong>
                    <p>{item.description}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <section>
          <div className="auth-form-panel mx-auto w-full max-w-[470px]">
            <div className="mb-7 flex items-center justify-between gap-3 lg:hidden">
              <StudyBuddyLogo />
              <ThemeToggle />
            </div>

            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-black uppercase text-accent">{authMode === "login" ? t("auth.welcomeBack") : t("auth.createProfile")}</p>
                <h2 className="mt-2 text-3xl font-black text-foreground">{authMode === "login" ? t("auth.login") : t("auth.register")}</h2>
              </div>
              <div className="grid h-12 w-12 place-items-center rounded-xl bg-muted text-accent">
                <ShieldCheck size={24} />
              </div>
            </div>

            <div className="mt-7 grid grid-cols-2 gap-2 rounded-xl bg-muted p-1">
              {authTabs.map((item) => (
                <button
                  className={`rounded-lg px-4 py-3 text-sm font-black transition ${
                    authMode === item.id ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                  }`}
                  key={item.id}
                  onClick={() => {
                    setAuthMode(item.id);
                    setError("");
                  }}
                  type="button"
                >
                  {item.label}
                </button>
              ))}
            </div>

            <form className="mt-7 space-y-5" onSubmit={handleSubmit}>
              <div>
                <label className="text-sm font-black text-foreground" htmlFor="email">
                  {t("auth.email")}
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-4 top-[1.15rem] text-muted-foreground" size={18} />
                  <input
                    className="auth-input pl-11"
                    id="email"
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="name@buddystudy.vn"
                    required
                    type="email"
                    value={email}
                  />
                </div>
              </div>

              <div>
                <label className="text-sm font-black text-foreground" htmlFor="password">
                  {t("auth.password")}
                </label>
                <div className="relative">
                  <LockKeyhole className="pointer-events-none absolute left-4 top-[1.15rem] text-muted-foreground" size={18} />
                  <input
                    className="auth-input pl-11"
                    id="password"
                    minLength={8}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder={t("auth.passwordPlaceholder")}
                    required
                    type="password"
                    value={password}
                  />
                </div>
              </div>

              {error ? <p className="rounded-xl border border-rose-300/60 bg-rose-100/70 px-4 py-3 text-sm font-bold text-rose-700">{error}</p> : null}

              <button className="primary-button w-full rounded-xl py-3.5" disabled={isSubmitting} type="submit">
                <UserRound size={18} />
                {isSubmitting ? t("auth.processing") : authMode === "login" ? t("auth.login") : t("auth.register")}
              </button>

              <button className="secondary-button w-full rounded-xl py-3" onClick={handleGuest} type="button">
                <Ticket size={18} />
                {t("auth.guestEntry")}
                <ArrowRight size={17} />
              </button>
            </form>
          </div>
        </section>
      </div>
    </main>
  );
}
