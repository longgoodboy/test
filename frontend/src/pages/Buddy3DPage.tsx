import { Bot, Coins, Image as ImageIcon, Lock, Sparkles } from "lucide-react";
import { isAxiosError } from "axios";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { Card } from "../components/Card";
import { CompactSectionHeader } from "../components/CompactSectionHeader";
import { TextClamp } from "../components/TextClamp";
import { getQuizPomodoroSessionUserKey, QUIZ_POMODORO_SESSION_UPDATED_EVENT, readActiveQuizPomodoroSession } from "../components/buddy/quizPomodoroBridge";
import { useCompanionModelStore } from "../components/buddy/useCompanionModelStore";
import { UnlockCelebrationModal } from "../features/notifications/UnlockCelebrationModal";
import { USER_NOTIFICATIONS_UPDATED_EVENT } from "../features/notifications/notificationEvents";
import { useUserStats } from "../features/user-stats/UserStatsProvider";
import { getLocalizedBackgroundContent, getLocalizedBuddyContent } from "../i18n/contentLocalization";
import { purchaseBuddy3DModel, purchaseRoomBackground } from "../services/buddy3dApi";

const accentTone = {
  amber: "from-amber-100 to-orange-50 text-amber-700 dark:from-amber-400/18 dark:to-orange-400/12 dark:text-amber-200",
  cyan: "from-cyan-100 to-sky-50 text-cyan-700 dark:from-cyan-400/18 dark:to-sky-400/12 dark:text-cyan-200",
  emerald: "from-emerald-100 to-green-50 text-emerald-700 dark:from-emerald-400/18 dark:to-green-400/12 dark:text-emerald-200",
  indigo: "from-indigo-100 to-blue-50 text-indigo-700 dark:from-indigo-400/18 dark:to-blue-400/12 dark:text-indigo-200",
  rose: "from-rose-100 to-pink-50 text-rose-700 dark:from-rose-400/18 dark:to-pink-400/12 dark:text-rose-200",
  violet: "from-violet-100 to-fuchsia-50 text-violet-700 dark:from-violet-400/18 dark:to-fuchsia-400/12 dark:text-violet-200",
} as const;

export function Buddy3DPage() {
  const { t, i18n } = useTranslation();
  const { mode, user } = useAuth();
  const locale = i18n.language.startsWith("en") ? "en-US" : "vi-VN";
  const { applyPurchaseResult, roomBackgrounds, storeCompanionModels } = useCompanionModelStore();
  const { applyStatsSnapshot, stats } = useUserStats();
  const quizSessionUserKey = getQuizPomodoroSessionUserKey(user?.id, mode);
  const [activeQuizSession, setActiveQuizSession] = useState(() => readActiveQuizPomodoroSession(quizSessionUserKey));
  const [pendingPurchases, setPendingPurchases] = useState<Record<string, boolean>>({});
  const [shopToast, setShopToast] = useState<null | { id: number; text: string; tone: "error" | "success" }>(null);
  const [celebration, setCelebration] = useState<null | {
    cost: number;
    itemKind: "background" | "model";
    itemName: string;
    status: "pending" | "success";
    targetUrl: string;
  }>(null);

  const localizedModels = storeCompanionModels.map((model) => getLocalizedBuddyContent(model, i18n.language));
  const localizedBackgrounds = roomBackgrounds.map((background) => getLocalizedBackgroundContent(background, i18n.language));
  const lockedModels = localizedModels.filter((model) => !model.unlocked);
  const lockedBackgrounds = localizedBackgrounds.filter((background) => !background.unlocked);
  const isPomodoroBreakMode = Boolean(activeQuizSession?.isOnBreak);
  const isLockedByActiveQuiz = mode !== "guest" && Boolean(activeQuizSession) && !isPomodoroBreakMode;
  const isLockedUntilFirstQuiz = mode === "authenticated" && !isPomodoroBreakMode && (stats?.quizCompleted ?? 0) <= 0;
  const isStoreLocked = isLockedByActiveQuiz || isLockedUntilFirstQuiz;

  useEffect(() => {
    const syncQuizSession = () => setActiveQuizSession(readActiveQuizPomodoroSession(quizSessionUserKey));

    syncQuizSession();
    window.addEventListener(QUIZ_POMODORO_SESSION_UPDATED_EVENT, syncQuizSession);
    window.addEventListener("storage", syncQuizSession);
    window.addEventListener("focus", syncQuizSession);

    return () => {
      window.removeEventListener(QUIZ_POMODORO_SESSION_UPDATED_EVENT, syncQuizSession);
      window.removeEventListener("storage", syncQuizSession);
      window.removeEventListener("focus", syncQuizSession);
    };
  }, [quizSessionUserKey]);

  useEffect(() => {
    if (!shopToast) return undefined;
    const timeoutId = window.setTimeout(() => setShopToast(null), 2600);
    return () => window.clearTimeout(timeoutId);
  }, [shopToast]);

  function showShopToast(tone: "error" | "success", text: string) {
    setShopToast({ id: Date.now(), text, tone });
  }

  function setItemPending(itemKey: string, isPending: boolean) {
    setPendingPurchases((current) => {
      if (isPending) {
        return { ...current, [itemKey]: true };
      }
      const next = { ...current };
      delete next[itemKey];
      return next;
    });
  }

  function getPurchaseErrorMessage(error: unknown, kind: "background" | "model") {
    if (!isAxiosError(error)) {
      return t(kind === "model" ? "store.unlockModelFailed" : "store.unlockBackgroundFailed");
    }

    const detail = error.response?.data?.detail;
    if (detail === "Not enough coins") {
      return t("store.errorInsufficientCoins");
    }
    if (detail === "3D model already owned" || detail === "Room background already owned") {
      return t("store.errorAlreadyOwned");
    }
    if (detail === "3D model not found" || detail === "Room background not found") {
      return t("store.errorNotFound");
    }
    return t(kind === "model" ? "store.unlockModelFailed" : "store.unlockBackgroundFailed");
  }

  async function handleModelUnlock(modelId: string) {
    const itemKey = `model:${modelId}`;
    if (pendingPurchases[itemKey]) return;
    setItemPending(itemKey, true);
    const model = localizedModels.find((item) => item.id === modelId);
    setCelebration({
      cost: model?.price ?? 0,
      itemKind: "model",
      itemName: model?.name ?? "new model",
      status: "pending",
      targetUrl: "/buddies",
    });
    try {
      const settings = await purchaseBuddy3DModel(modelId);
      applyPurchaseResult("model", modelId, settings);
      applyStatsSnapshot(settings.userStats ?? null);
      showShopToast("success", t("store.unlockModelSuccess"));
      setCelebration((current) => (current?.itemKind === "model" && current.itemName === (model?.name ?? "new model")
        ? { ...current, status: "success" }
        : current));
      window.dispatchEvent(new Event(USER_NOTIFICATIONS_UPDATED_EVENT));
    } catch (error) {
      setCelebration(null);
      showShopToast("error", getPurchaseErrorMessage(error, "model"));
    } finally {
      setItemPending(itemKey, false);
    }
  }

  async function handleBackgroundUnlock(backgroundId: string) {
    const itemKey = `background:${backgroundId}`;
    if (pendingPurchases[itemKey]) return;
    setItemPending(itemKey, true);
    const background = localizedBackgrounds.find((item) => item.id === backgroundId);
    setCelebration({
      cost: background?.price ?? 0,
      itemKind: "background",
      itemName: background?.name ?? "new background",
      status: "pending",
      targetUrl: "/buddies",
    });
    try {
      const settings = await purchaseRoomBackground(backgroundId);
      applyPurchaseResult("background", backgroundId, settings);
      applyStatsSnapshot(settings.userStats ?? null);
      showShopToast("success", t("store.unlockBackgroundSuccess"));
      setCelebration((current) => (current?.itemKind === "background" && current.itemName === (background?.name ?? "new background")
        ? { ...current, status: "success" }
        : current));
      window.dispatchEvent(new Event(USER_NOTIFICATIONS_UPDATED_EVENT));
    } catch (error) {
      setCelebration(null);
      showShopToast("error", getPurchaseErrorMessage(error, "background"));
    } finally {
      setItemPending(itemKey, false);
    }
  }

  if (isStoreLocked) {
    return (
      <Card className="mx-auto max-w-3xl p-8 text-center" data-onboarding="shop-page">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-primary/10 text-primary">
          <Lock size={24} />
        </div>
        <p className="mt-4 text-xs font-black uppercase tracking-[0.14em] text-muted-foreground">{t("layout.lockedTitle")}</p>
        <h1 className="mt-2 text-3xl font-black text-foreground">{t("layout.lockedHeading", { label: t("nav.store") })}</h1>
        <p className="mx-auto mt-3 max-w-xl text-sm font-semibold leading-6 text-muted-foreground">{t("layout.lockedMessage")}</p>
        <Link className="primary-button mt-6 justify-center" to="/quiz">
          {t("layout.lockedCta")}
        </Link>
      </Card>
    );
  }

  return (
    <div className="space-y-8" data-onboarding="shop-page">
      <UnlockCelebrationModal
        cost={celebration?.cost ?? 0}
        itemKind={celebration?.itemKind ?? "model"}
        itemName={celebration?.itemName ?? ""}
        onClose={() => setCelebration(null)}
        open={Boolean(celebration)}
        status={celebration?.status ?? "success"}
        targetUrl={celebration?.targetUrl ?? "/buddies"}
      />

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-3xl font-black text-foreground">{t("store.title")}</h1>
          <TextClamp className="mt-2 text-sm font-semibold leading-6 text-muted-foreground" lines={1} title={t("store.description")}>
            {t("store.description")}
          </TextClamp>
        </div>

        <div className="inline-flex items-center gap-2 rounded-full border border-amber-300/70 bg-amber-500/12 px-4 py-2 text-sm font-black text-amber-800 dark:border-amber-400/20 dark:text-amber-200">
          <Coins size={16} />
          {(stats?.coins ?? 0).toLocaleString(locale)} {t("buddySelection.coins").toLowerCase()}
        </div>
      </div>

      {shopToast ? (
        <div
          className={`rounded-[1.2rem] border px-4 py-3 text-sm font-semibold shadow-soft ${
            shopToast.tone === "success"
              ? "border-emerald-300/40 bg-emerald-500/10 text-emerald-700 dark:border-emerald-300/20 dark:bg-emerald-400/10 dark:text-emerald-200"
              : "border-rose-300/40 bg-rose-500/10 text-rose-700 dark:border-rose-300/20 dark:bg-rose-400/10 dark:text-rose-200"
          }`}
          key={shopToast.id}
        >
          {shopToast.text}
        </div>
      ) : null}

      <div className="flex flex-wrap gap-3">
        <Link className="secondary-button" to="/buddy-room">
          {t("store.goBuddyRoom")}
        </Link>
        <Link className="secondary-button" to="/buddies">
          {t("store.viewCollection")}
        </Link>
      </div>

      <section className="space-y-4">
        <CompactSectionHeader action={<Bot className="text-brand-700 dark:text-violet-200" size={22} />} title={t("store.models")} />

        {lockedModels.length ? (
          <div className="grid gap-5 md:grid-cols-2">
            {lockedModels.map((model) => {
              const busy = Boolean(pendingPurchases[`model:${model.id}`]);

              return (
                <Card className="p-5" key={model.id}>
                  <div className="flex items-start justify-between gap-4">
                    <div className={`grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br ${accentTone[model.accent]}`}>
                      <Sparkles size={24} />
                    </div>
                    <span className="rounded-full bg-amber-500/12 px-3 py-1 text-xs font-bold text-amber-700 dark:text-amber-300">
                      {t("store.lockedWithCoins", { price: model.price ?? 1 })}
                    </span>
                  </div>

                  <h3 className="mt-5 text-xl font-black text-foreground">{model.name}</h3>

                  <button className="primary-button mt-6 w-full disabled:cursor-not-allowed disabled:opacity-55" data-onboarding="shop-action" disabled={busy} onClick={() => void handleModelUnlock(model.id)} type="button">
                    <Lock size={18} />
                    {busy ? t("store.purchasing") : t("store.unlockModel", { price: model.price ?? 1 })}
                  </button>
                </Card>
              );
            })}
          </div>
        ) : (
          <Card className="p-5">
            <p className="text-sm font-semibold text-muted-foreground">{t("store.emptyModels")}</p>
          </Card>
        )}
      </section>

      <section className="space-y-4">
        <CompactSectionHeader action={<ImageIcon className="text-brand-700 dark:text-violet-200" size={22} />} title={t("store.backgrounds")} />

        {lockedBackgrounds.length ? (
          <div className="grid gap-5 md:grid-cols-2">
            {lockedBackgrounds.map((background) => {
              const busy = Boolean(pendingPurchases[`background:${background.id}`]);

              return (
                <Card className="p-4" key={background.id}>
                  <div className="overflow-hidden rounded-[1.5rem] border border-border bg-muted">
                    <img alt={background.name} className="h-44 w-full object-cover" src={background.imageUrl} />
                  </div>

                  <div className="mt-4 flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <h3 className="text-xl font-black text-foreground">{background.name}</h3>
                    </div>
                    <span className="rounded-full bg-amber-500/12 px-3 py-1 text-xs font-bold text-amber-700 dark:text-amber-300">
                      {t("store.lockedWithCoins", { price: background.price ?? 1 })}
                    </span>
                  </div>

                  <button
                    className="primary-button mt-5 w-full disabled:cursor-not-allowed disabled:opacity-55"
                    data-onboarding="shop-action"
                    disabled={busy}
                    onClick={() => void handleBackgroundUnlock(background.id)}
                    type="button"
                  >
                    <Lock size={18} />
                    {busy ? t("store.purchasing") : t("store.unlockBackground", { price: background.price ?? 1 })}
                  </button>
                </Card>
              );
            })}
          </div>
        ) : (
          <Card className="p-5">
            <p className="text-sm font-semibold text-muted-foreground">{t("store.emptyBackgrounds")}</p>
          </Card>
        )}
      </section>
    </div>
  );
}
