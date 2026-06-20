import { Laptop2, MoonStar, SunMedium } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useTheme } from "../theme/ThemeProvider";

type ThemeToggleProps = {
  compact?: boolean;
  className?: string;
};

export function ThemeToggle({ compact = false, className = "" }: ThemeToggleProps) {
  const { setTheme, theme } = useTheme();
  const { t } = useTranslation();
  const themeOptions = [
    { icon: SunMedium, label: t("theme.light"), value: "light" as const },
    { icon: MoonStar, label: t("theme.dark"), value: "dark" as const },
    { icon: Laptop2, label: t("theme.system"), value: "system" as const },
  ];

  return (
    <div className={`theme-toggle ${compact ? "theme-toggle-compact" : ""} ${className}`.trim()}>
      {themeOptions.map(({ icon: Icon, label, value }) => {
        const isActive = theme === value;

        return (
          <button
            aria-label={label}
            aria-pressed={isActive}
            className={`theme-toggle-option ${isActive ? "theme-toggle-option-active" : ""}`}
            key={value}
            onClick={() => setTheme(value)}
            title={label}
            type="button"
          >
            <Icon size={compact ? 16 : 18} />
          </button>
        );
      })}
    </div>
  );
}
