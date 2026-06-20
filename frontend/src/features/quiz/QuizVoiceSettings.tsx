import { useTranslation } from "react-i18next";
import type { QuizSpeechSettings, QuizVoiceGender } from "./useQuizSpeech";

type QuizVoiceSettingsProps = {
  isSupported: boolean;
  settings: QuizSpeechSettings;
  updateSettings: (patch: Partial<QuizSpeechSettings>) => void;
};

export function QuizVoiceSettings({ isSupported, settings, updateSettings }: QuizVoiceSettingsProps) {
  const { t } = useTranslation();
  const genderOptions: Array<{ label: string; value: QuizVoiceGender }> = [
    { label: t("quiz.voice.female"), value: "female" },
    { label: t("quiz.voice.male"), value: "male" },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-black uppercase tracking-[0.14em] text-muted-foreground">{t("quiz.voice.title")}</p>
          <p className="mt-1 text-sm font-semibold text-muted-foreground">
            {isSupported ? t("quiz.voice.hint") : t("quiz.voice.unsupported")}
          </p>
        </div>
        <label className="inline-flex items-center gap-2 text-sm font-bold text-foreground">
          <input
            checked={settings.enabled}
            className="h-4 w-4 accent-primary"
            disabled={!isSupported}
            onChange={(event) => updateSettings({ enabled: event.target.checked })}
            type="checkbox"
          />
          {t("quiz.voice.toggle")}
        </label>
      </div>

      <div className="flex flex-wrap gap-2">
        {genderOptions.map((option) => {
          const isActive = settings.gender === option.value;
          return (
            <button
              className={`rounded-full px-3 py-2 text-xs font-black uppercase tracking-[0.12em] transition ${
                isActive
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "border border-border/70 bg-card text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
              disabled={!isSupported}
              key={option.value}
              onClick={() => updateSettings({ gender: option.value })}
              type="button"
            >
              {option.label}
            </button>
          );
        })}
      </div>

      <label className="grid gap-2">
        <div className="flex items-center justify-between gap-3 text-sm font-bold text-foreground">
          <span>{t("quiz.voice.rate")}</span>
          <span>{settings.rate.toFixed(2)}x</span>
        </div>
        <input
          className="h-2 w-full accent-primary"
          disabled={!isSupported}
          max="1.3"
          min="0.7"
          onChange={(event) => updateSettings({ rate: Number(event.target.value) })}
          step="0.05"
          type="range"
          value={settings.rate}
        />
      </label>

      <label className="grid gap-2">
        <div className="flex items-center justify-between gap-3 text-sm font-bold text-foreground">
          <span>{t("quiz.voice.volume")}</span>
          <span>{Math.round(settings.volume * 100)}%</span>
        </div>
        <input
          className="h-2 w-full accent-primary"
          disabled={!isSupported}
          max="1"
          min="0"
          onChange={(event) => updateSettings({ volume: Number(event.target.value) })}
          step="0.05"
          type="range"
          value={settings.volume}
        />
      </label>
    </div>
  );
}
