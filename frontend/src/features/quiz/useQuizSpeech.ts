import { useCallback, useEffect, useMemo, useRef, useState } from "react";

export type QuizVoiceGender = "female" | "male";

export type QuizSpeechSettings = {
  enabled: boolean;
  gender: QuizVoiceGender;
  rate: number;
  volume: number;
};

type UseQuizSpeechOptions = {
  onSpeakingChange?: (isSpeaking: boolean) => void;
};

type SpeakQuestionArgs = {
  key: string;
  text: string;
};

type UseQuizSpeechResult = {
  cancel: () => void;
  isSupported: boolean;
  isVoiceEnabled: boolean;
  settings: QuizSpeechSettings;
  speakQuestion: (args: SpeakQuestionArgs) => void;
  speakingKey: string | null;
  updateSettings: (patch: Partial<QuizSpeechSettings>) => void;
};

const STORAGE_KEY = "study-buddy:quiz-speech-settings";
const DEFAULT_SETTINGS: QuizSpeechSettings = {
  enabled: true,
  gender: "female",
  rate: 1,
  volume: 1,
};
const DEFAULT_LANGUAGE = "en-US";

const FEMALE_HINTS = ["female", "zira", "hoaimy", "susan", "aria", "jenny", "girl", "woman"];
const MALE_HINTS = ["male", "david", "namminh", "minh", "andrew", "guy", "man", "brian"];

function readStoredSettings(): QuizSpeechSettings {
  if (typeof window === "undefined") {
    return DEFAULT_SETTINGS;
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return DEFAULT_SETTINGS;
    }

    const parsed = JSON.parse(raw) as Partial<QuizSpeechSettings>;
    return {
      enabled: parsed.enabled ?? DEFAULT_SETTINGS.enabled,
      gender: parsed.gender === "male" ? "male" : "female",
      rate: typeof parsed.rate === "number" ? Math.max(0.7, Math.min(1.3, parsed.rate)) : DEFAULT_SETTINGS.rate,
      volume: typeof parsed.volume === "number" ? Math.max(0, Math.min(1, parsed.volume)) : DEFAULT_SETTINGS.volume,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function normalizeVoiceName(name: string) {
  return name.trim().toLowerCase();
}

function isEnglishVoice(voice: SpeechSynthesisVoice) {
  const lang = voice.lang.toLowerCase();
  return lang.includes("en-us") || lang.startsWith("en");
}

function getGenderHints(gender: QuizVoiceGender) {
  return gender === "male" ? MALE_HINTS : FEMALE_HINTS;
}

function resolvePreferredVoice(voices: SpeechSynthesisVoice[], gender: QuizVoiceGender) {
  const englishVoices = voices.filter(isEnglishVoice);
  const hintMatches = englishVoices.filter((voice) => {
    const normalized = normalizeVoiceName(voice.name);
    return getGenderHints(gender).some((hint) => normalized.includes(hint));
  });

  return hintMatches[0] ?? englishVoices[0] ?? voices[0] ?? null;
}

function getPitchForGender(gender: QuizVoiceGender) {
  return gender === "male" ? 0.9 : 1.12;
}

function sanitizeQuizSpeechText(text: string) {
  return text
    .replace(/_+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function useQuizSpeech(options: UseQuizSpeechOptions = {}): UseQuizSpeechResult {
  const { onSpeakingChange } = options;
  const [settings, setSettings] = useState<QuizSpeechSettings>(() => readStoredSettings());
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [speakingKey, setSpeakingKey] = useState<string | null>(null);
  const requestIdRef = useRef(0);
  const isSupported = typeof window !== "undefined" && "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;

  const updateVoiceList = useCallback(() => {
    if (!isSupported) {
      return;
    }
    setVoices(window.speechSynthesis.getVoices());
  }, [isSupported]);

  useEffect(() => {
    if (!isSupported) {
      return;
    }

    updateVoiceList();
    window.speechSynthesis.addEventListener("voiceschanged", updateVoiceList);
    return () => {
      window.speechSynthesis.removeEventListener("voiceschanged", updateVoiceList);
    };
  }, [isSupported, updateVoiceList]);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  }, [settings]);

  const cancel = useCallback(() => {
    requestIdRef.current += 1;
    setSpeakingKey(null);
    onSpeakingChange?.(false);
    if (!isSupported) {
      return;
    }
    window.speechSynthesis.cancel();
  }, [isSupported, onSpeakingChange]);

  useEffect(() => cancel, [cancel]);

  const preferredVoice = useMemo(
    () => resolvePreferredVoice(voices, settings.gender),
    [settings.gender, voices],
  );

  const speakQuestion = useCallback(({ key, text }: SpeakQuestionArgs) => {
    if (!isSupported || !settings.enabled) {
      return;
    }

    const normalizedText = sanitizeQuizSpeechText(text);
    if (!normalizedText) {
      return;
    }

    cancel();
    const requestId = requestIdRef.current;
    const utterance = new SpeechSynthesisUtterance(normalizedText);
    utterance.lang = DEFAULT_LANGUAGE;
    utterance.rate = settings.rate;
    utterance.volume = settings.volume;
    utterance.pitch = getPitchForGender(settings.gender);
    if (preferredVoice) {
      utterance.voice = preferredVoice;
    }

    utterance.onstart = () => {
      if (requestIdRef.current !== requestId) {
        return;
      }
      setSpeakingKey(key);
      onSpeakingChange?.(true);
    };

    utterance.onend = () => {
      if (requestIdRef.current !== requestId) {
        return;
      }
      setSpeakingKey(null);
      onSpeakingChange?.(false);
    };

    utterance.onerror = () => {
      if (requestIdRef.current !== requestId) {
        return;
      }
      setSpeakingKey(null);
      onSpeakingChange?.(false);
    };

    window.speechSynthesis.speak(utterance);
  }, [cancel, isSupported, onSpeakingChange, preferredVoice, settings.enabled, settings.gender, settings.rate, settings.volume]);

  const updateSettings = useCallback((patch: Partial<QuizSpeechSettings>) => {
    setSettings((current) => ({
      enabled: patch.enabled ?? current.enabled,
      gender: patch.gender ?? current.gender,
      rate: patch.rate ?? current.rate,
      volume: patch.volume ?? current.volume,
    }));
  }, []);

  return {
    cancel,
    isSupported,
    isVoiceEnabled: settings.enabled,
    settings,
    speakQuestion,
    speakingKey,
    updateSettings,
  };
}
