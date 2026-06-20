import { Bell, BellOff, CheckCircle2, RefreshCw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { usePushSubscription } from "./usePushSubscription";

export function NotificationPermissionCard() {
  const { t } = useTranslation();
  const { isLoading, message, refresh, requestAndRegister, state } = usePushSubscription();

  if (state === "disabled_by_config") {
    return null;
  }

  const statusCopy = t(`notifications.permission.status.${state}`);
  const canRequest = state === "default" || state === "registration_error" || state === "granted";

  return (
    <section className="rounded-2xl border border-border/80 bg-card/95 p-4 shadow-soft backdrop-blur">
      <div className="flex items-start gap-3">
        <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary">
          {state === "denied" || state === "unsupported" ? <BellOff size={19} /> : state === "registered" ? <CheckCircle2 size={19} /> : <Bell size={19} />}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-black uppercase tracking-[0.12em] text-muted-foreground">{t("notifications.permission.label")}</p>
          <p className="mt-1 text-sm font-semibold leading-6 text-foreground">{statusCopy}</p>
          {message ? <p className="mt-2 text-xs font-bold text-rose-600">{message}</p> : null}
          {canRequest ? (
            <button className="primary-button mt-3 w-full rounded-xl px-4 py-2.5 text-sm disabled:cursor-not-allowed disabled:opacity-55" disabled={isLoading} onClick={requestAndRegister} type="button">
              {isLoading ? <RefreshCw className="animate-spin" size={16} /> : <Bell size={16} />}
              {t("notifications.permission.enable")}
            </button>
          ) : state === "registered" ? (
            <button className="secondary-button mt-3 w-full rounded-xl px-4 py-2.5 text-sm disabled:cursor-not-allowed disabled:opacity-55" disabled={isLoading} onClick={refresh} type="button">
              <RefreshCw size={16} />
              {t("notifications.permission.refresh")}
            </button>
          ) : null}
        </div>
      </div>
    </section>
  );
}
