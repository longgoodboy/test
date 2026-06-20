import { Languages } from "lucide-react";
import { useTranslation } from "react-i18next";
import { type AppLanguage, setAppLanguage } from "../i18n";

const options: AppLanguage[] = ["vi", "en"];

type LanguageToggleProps = {
  className?: string;
  compact?: boolean;
};

export function LanguageToggle({ className = "", compact = false }: LanguageToggleProps) {
  const { i18n, t } = useTranslation();
  const activeLanguage = (i18n.language.startsWith("en") ? "en" : "vi") as AppLanguage;

  return (
    <div
      aria-label={t("common.language")}
      className={`flex items-center gap-1 rounded-xl border border-border/80 bg-card/88 p-1 shadow-sm ${className}`.trim()}
      role="group"
    >
      {!compact ? (
        <div className="grid h-9 w-9 place-items-center rounded-lg bg-muted text-muted-foreground">
          <Languages size={16} />
        </div>
      ) : null}
      {options.map((language) => {
        const isActive = activeLanguage === language;
        return (
          <button
            aria-pressed={isActive}
            className={`rounded-lg px-3 py-2 text-xs font-black uppercase tracking-[0.12em] transition ${
              isActive
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
            }`}
            key={language}
            onClick={() => void setAppLanguage(language)}
            type="button"
          >
            {t(`language.${language}`)}
          </button>
        );
      })}
    </div>
  );
}
