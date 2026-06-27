export type SpeakOptions = {
  rate?: number;
  pitch?: number;
  volume?: number;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: () => void;
};

let cachedVoices: SpeechSynthesisVoice[] = [];
const FEMALE_VOICE_HINTS = [
  "female",
  "woman",
  "girl",
  "zira",
  "linh",
  "mai",
  "anna",
  "susan",
  "jenny",
  "aria",
  "hanna",
  "victoria",
];

function getSpeechSynthesis(): SpeechSynthesis | null {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return null;
  }
  return window.speechSynthesis;
}

function readVoices() {
  const speech = getSpeechSynthesis();
  cachedVoices = speech?.getVoices() ?? [];
  return cachedVoices;
}

function normalizeVoiceName(voice: SpeechSynthesisVoice) {
  return `${voice.name} ${voice.lang}`.toLowerCase();
}

function isVietnameseVoice(voice: SpeechSynthesisVoice) {
  const name = normalizeVoiceName(voice);
  return (
    voice.lang === "vi-VN" ||
    voice.lang.toLowerCase().startsWith("vi") ||
    name.includes("vietnam") ||
    name.includes("vietnamese")
  );
}

function isEnglishVoice(voice: SpeechSynthesisVoice) {
  const lang = voice.lang.toLowerCase();
  return lang.includes("en-us") || lang.startsWith("en");
}

function isFemaleLeaningVoice(voice: SpeechSynthesisVoice) {
  const name = normalizeVoiceName(voice);
  return FEMALE_VOICE_HINTS.some((hint) => name.includes(hint));
}

export function isSpeechSupported(): boolean {
  return getSpeechSynthesis() !== null && typeof SpeechSynthesisUtterance !== "undefined";
}

export function preloadVoices(callback?: () => void): void {
  const speech = getSpeechSynthesis();
  if (!speech) {
    callback?.();
    return;
  }

  const notify = () => callback?.();
  const voices = readVoices();
  if (voices.length > 0) {
    notify();
    return;
  }

  const handleVoicesChanged = () => {
    readVoices();
    speech.removeEventListener("voiceschanged", handleVoicesChanged);
    notify();
  };

  speech.addEventListener("voiceschanged", handleVoicesChanged);

  window.setTimeout(() => {
    readVoices();
    speech.removeEventListener("voiceschanged", handleVoicesChanged);
    notify();
  }, 1200);
}

export function getVietnameseVoice(): SpeechSynthesisVoice | null {
  const voices = cachedVoices.length > 0 ? cachedVoices : readVoices();
  if (voices.length === 0) return null;

  const vietnameseVoices = voices.filter(isVietnameseVoice);
  const femaleVietnameseVoice =
    vietnameseVoices.find((voice) => voice.lang === "vi-VN" && isFemaleLeaningVoice(voice)) ??
    vietnameseVoices.find((voice) => isFemaleLeaningVoice(voice));

  return (
    femaleVietnameseVoice ??
    vietnameseVoices.find((voice) => voice.lang === "vi-VN") ??
    vietnameseVoices[0] ??
    voices[0] ??
    null
  );
}

export function getEnglishVoice(): SpeechSynthesisVoice | null {
  const voices = cachedVoices.length > 0 ? cachedVoices : readVoices();
  if (voices.length === 0) return null;

  const englishVoices = voices.filter(isEnglishVoice);
  const femaleEnglishVoice =
    englishVoices.find((voice) => voice.lang.toLowerCase() === "en-us" && isFemaleLeaningVoice(voice)) ??
    englishVoices.find((voice) => isFemaleLeaningVoice(voice));

  return femaleEnglishVoice ?? englishVoices.find((voice) => voice.lang.toLowerCase() === "en-us") ?? englishVoices[0] ?? voices[0] ?? null;
}

export function speakText(text: string, language: "vi-VN" | "en-US", options: SpeakOptions = {}): void {
  const speech = getSpeechSynthesis();
  if (!speech || !text.trim()) {
    options.onError?.();
    return;
  }

  try {
    speech.cancel();
    const utterance = new SpeechSynthesisUtterance(text.trim());
    utterance.lang = language;
    utterance.rate = options.rate ?? (language === "vi-VN" ? 1.02 : 1);
    utterance.pitch = options.pitch ?? (language === "vi-VN" ? 1.08 : 1.12);
    utterance.volume = options.volume ?? 1;

    const preferredVoice = language === "vi-VN" ? getVietnameseVoice() : getEnglishVoice();
    if (preferredVoice) {
      utterance.voice = preferredVoice;
    }

    utterance.onstart = () => options.onStart?.();
    utterance.onend = () => options.onEnd?.();
    utterance.onerror = () => options.onError?.();

    speech.speak(utterance);
  } catch {
    options.onError?.();
  }
}

export function speakVietnamese(text: string, options: SpeakOptions = {}): void {
  speakText(text, "vi-VN", options);
}

export function stopSpeaking(): void {
  const speech = getSpeechSynthesis();
  speech?.cancel();
}
