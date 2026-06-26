import { Check, Languages, Laptop2, MoonStar, Settings2, SunMedium } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { type AppLanguage, setAppLanguage } from "../i18n";
import { useTheme } from "../theme/ThemeProvider";

const languageOptions: AppLanguage[] = ["vi", "en"];

type MobileQuickSettingsMenuProps = {
  className?: string;
  fullWidth?: boolean;
  hideAboveSm?: boolean;
  inlinePanel?: boolean;
};

export function MobileQuickSettingsMenu({
  className = "",
  fullWidth = false,
  hideAboveSm = true,
  inlinePanel = false,
}: MobileQuickSettingsMenuProps) {
  const { i18n, t } = useTranslation();
  const { setTheme, theme } = useTheme();
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const activeLanguage = (i18n.language.startsWith("en") ? "en" : "vi") as AppLanguage;
  const themeOptions = [
    { icon: SunMedium, label: t("theme.light"), value: "light" as const },
    { icon: MoonStar, label: t("theme.dark"), value: "dark" as const },
    { icon: Laptop2, label: t("theme.system"), value: "system" as const },
  ];

  useEffect(() => {
    if (!isOpen) return undefined;

    function handlePointerDown(event: MouseEvent) {
      if (!containerRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    }

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  return (
    <div className={`relative ${hideAboveSm ? "sm:hidden" : ""} ${className}`.trim()} ref={containerRef}>
      <button
        aria-expanded={isOpen}
        aria-haspopup="menu"
        aria-label={t("common.settings")}
        className={`rounded-xl border border-border/80 bg-card/92 text-muted-foreground shadow-sm transition hover:border-primary/25 hover:bg-muted/70 hover:text-foreground ${
          fullWidth ? "flex h-11 w-full items-center justify-center gap-2 px-4" : "grid h-10 w-10 place-items-center sm:h-12 sm:w-12"
        }`}
        onClick={() => setIsOpen((current) => !current)}
        type="button"
      >
        <Settings2 size={18} />
        {fullWidth ? <span className="text-sm font-black">{t("common.settings")}</span> : null}
      </button>

      {isOpen ? (
        <div
          className={`${inlinePanel ? "relative mt-3 w-full" : "absolute top-full z-50 mt-2"} overflow-hidden rounded-[1.35rem] border border-border/80 bg-card/95 p-3 text-card-foreground shadow-[0_20px_48px_rgba(15,23,42,0.22)] backdrop-blur-xl ${
            inlinePanel ? "" : fullWidth ? "left-0 right-0 w-full" : "right-0 w-[min(18rem,calc(100vw-1.5rem))]"
          }`}
        >
          <div className="rounded-2xl border border-border/70 bg-muted/35 p-3">
            <div className="flex items-center gap-2 text-xs font-black uppercase tracking-[0.12em] text-muted-foreground">
              <Languages size={14} />
              {t("common.language")}
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {languageOptions.map((language) => {
                const isActive = activeLanguage === language;
                return (
                  <button
                    aria-pressed={isActive}
                    className={`flex items-center justify-between rounded-xl px-3 py-2 text-xs font-black uppercase tracking-[0.08em] transition ${
                      isActive ? "bg-primary text-primary-foreground shadow-sm" : "bg-card text-foreground hover:bg-background"
                    }`}
                    key={language}
                    onClick={() => {
                      void setAppLanguage(language);
                      setIsOpen(false);
                    }}
                    type="button"
                  >
                    <span>{t(`language.${language}`)}</span>
                    {isActive ? <Check size={14} /> : null}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-3 rounded-2xl border border-border/70 bg-muted/35 p-3">
            <div className="flex items-center gap-2 text-xs font-black uppercase tracking-[0.12em] text-muted-foreground">
              <MoonStar size={14} />
              {t("common.theme")}
            </div>
            <div className="mt-3 space-y-2">
              {themeOptions.map(({ icon: Icon, label, value }) => {
                const isActive = theme === value;
                return (
                  <button
                    aria-pressed={isActive}
                    className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm font-bold transition ${
                      isActive ? "bg-primary text-primary-foreground shadow-sm" : "bg-card text-foreground hover:bg-background"
                    }`}
                    key={value}
                    onClick={() => {
                      setTheme(value);
                      setIsOpen(false);
                    }}
                    type="button"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <Icon size={16} />
                      <span className="truncate">{label}</span>
                    </span>
                    {isActive ? <Check size={14} /> : null}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
