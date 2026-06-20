import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import en from "./locales/en.json";
import vi from "./locales/vi.json";

export const LANGUAGE_STORAGE_KEY = "buddy-study-language";
export const DEFAULT_LANGUAGE = "vi";
export const SUPPORTED_LANGUAGES = ["vi", "en"] as const;

export type AppLanguage = (typeof SUPPORTED_LANGUAGES)[number];

export function normalizeLanguage(value?: string | null): AppLanguage {
  if (!value) return DEFAULT_LANGUAGE;
  const lowered = value.toLowerCase();
  if (lowered.startsWith("en")) return "en";
  return "vi";
}

function readInitialLanguage(): AppLanguage {
  if (typeof window === "undefined") {
    return DEFAULT_LANGUAGE;
  }

  const stored = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
  if (stored) {
    return normalizeLanguage(stored);
  }

  return DEFAULT_LANGUAGE;
}

export function setAppLanguage(language: AppLanguage) {
  if (typeof window !== "undefined") {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
  }
  return i18n.changeLanguage(language);
}

void i18n
  .use(initReactI18next)
  .init({
    resources: {
      en: { translation: en },
      vi: { translation: vi },
    },
    lng: readInitialLanguage(),
    fallbackLng: "vi",
    interpolation: {
      escapeValue: false,
    },
    returnNull: false,
  });

if (typeof window !== "undefined") {
  window.localStorage.setItem(LANGUAGE_STORAGE_KEY, normalizeLanguage(i18n.language));
}

export default i18n;
