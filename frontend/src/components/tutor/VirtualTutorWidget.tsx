import { Grip, Maximize2, Minimize2, RotateCcw, Volume2, VolumeX } from "lucide-react";
import type { TFunction } from "i18next";
import { useContext, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { isSpeechSupported, preloadVoices, speakText, stopSpeaking } from "../../services/speechService";
import { OnboardingContext } from "../../features/onboarding/OnboardingProvider";
import { TutorAvatar } from "./TutorAvatar";
import { TutorBubble } from "./TutorBubble";
import type { TutorEmotion, TutorEvent, TutorMode, TutorResponse } from "./tutorTypes";
import { getTutorResponseForEvent } from "./useTutorGuide";

type VirtualTutorWidgetProps = {
  anchorClassName?: string;
  context?: unknown;
  event?: TutorEvent;
  eventKey?: string | number;
  initialEvent?: TutorEvent;
  initialMessage?: string;
  interruptKey?: string | number;
  minimizedByDefault?: boolean;
  mode?: TutorMode;
};

type TutorPosition = {
  x: number;
  y: number;
};

const VOICE_STORAGE_KEY = "study-buddy:tutor-voice-enabled";
const COLLAPSE_STORAGE_KEY = "study-buddy:tutor-collapsed";
const POSITION_STORAGE_KEY = "virtual_tutor_position_v3";

function getViewportMeta() {
  if (typeof window === "undefined") {
    return {
      isMobile: false,
      isShortViewport: false,
      width: 1280,
      height: 720,
    };
  }

  return {
    isMobile: window.innerWidth < 768,
    isShortViewport: window.innerHeight < 780,
    width: window.innerWidth,
    height: window.innerHeight,
  };
}

function resolveInitialResponse(
  translate: TFunction,
  initialEvent?: TutorEvent,
  initialMessage?: string,
): TutorResponse {
  if (initialMessage?.trim()) {
    return {
      emotion: "encourage",
      message: initialMessage.trim(),
      shouldSpeak: true,
    };
  }

  if (initialEvent) {
    return getTutorResponseForEvent(initialEvent, translate);
  }

  return {
    emotion: "idle",
    message: "",
    shouldSpeak: false,
  };
}

function clampPosition(position: TutorPosition, size: { width: number; height: number }) {
  if (typeof window === "undefined") return position;

  const maxX = Math.max(8, window.innerWidth - size.width - 8);
  const maxY = Math.max(8, window.innerHeight - size.height - 8);

  return {
    x: Math.min(Math.max(8, position.x), maxX),
    y: Math.min(Math.max(8, position.y), maxY),
  };
}

function getDefaultPosition(
  size: { width: number; height: number },
  options?: { collapsed?: boolean; mode?: TutorMode },
): TutorPosition {
  if (typeof window === "undefined") {
    return { x: 16, y: 16 };
  }

  const viewport = getViewportMeta();
  const isQuizMobile = viewport.isMobile && options?.mode === "quiz";

  if (isQuizMobile) {
    const mobileTopOffset = options?.collapsed ? 88 : 104;
    return clampPosition(
      {
        x: viewport.width - size.width - 12,
        y: Math.min(mobileTopOffset, viewport.height - size.height - 16),
      },
      size,
    );
  }

  return clampPosition(
    {
      x: window.innerWidth - size.width - 24,
      y: window.innerHeight - size.height - 24,
    },
    size,
  );
}

function getEstimatedWidgetSize(
  collapsed: boolean,
  options?: { mode?: TutorMode; isMobile?: boolean; isShortViewport?: boolean },
) {
  if (options?.isMobile && options?.mode === "quiz") {
    if (collapsed) {
      return { width: 142, height: 102 };
    }

    return options.isShortViewport ? { width: 236, height: 214 } : { width: 244, height: 226 };
  }

  return collapsed ? { width: 168, height: 118 } : { width: 308, height: 316 };
}

export function VirtualTutorWidget({
  anchorClassName = "",
  context: _context,
  event,
  eventKey,
  initialEvent,
  initialMessage,
  interruptKey,
  minimizedByDefault = false,
  mode = "idle",
}: VirtualTutorWidgetProps) {
  const { i18n, t } = useTranslation();
  const onboardingContext = useContext(OnboardingContext);
  const isOnboardingMode = mode === "onboarding";
  const isQuizMode = mode === "quiz";
  const initialResponse = useMemo(
    () => resolveInitialResponse(t, initialEvent, initialMessage),
    [initialEvent, initialMessage, t],
  );
  const [message, setMessage] = useState(initialResponse.message);
  const [emotion, setEmotion] = useState<TutorEmotion>(initialResponse.emotion);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState<boolean>(() => {
    if (typeof window === "undefined") return true;
    const stored = window.localStorage.getItem(VOICE_STORAGE_KEY);
    return stored === null ? true : stored === "true";
  });
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    if (typeof window === "undefined") return minimizedByDefault;
    const stored = window.localStorage.getItem(COLLAPSE_STORAGE_KEY);
    return stored === null ? minimizedByDefault : stored === "true";
  });
  const [position, setPosition] = useState<TutorPosition | null>(() => {
    if (typeof window === "undefined") return null;
    const stored = window.localStorage.getItem(POSITION_STORAGE_KEY);
    if (!stored) {
      return getDefaultPosition(getEstimatedWidgetSize(minimizedByDefault));
    }

    try {
      const parsed = JSON.parse(stored) as TutorPosition;
      if (typeof parsed?.x === "number" && typeof parsed?.y === "number") {
        return parsed;
      }
    } catch {
      // Ignore invalid saved values.
    }

    return getDefaultPosition(getEstimatedWidgetSize(minimizedByDefault));
  });
  const [isDragging, setIsDragging] = useState(false);
  const [hasDraggedThisSession, setHasDraggedThisSession] = useState(false);
  const [viewportMeta, setViewportMeta] = useState(getViewportMeta);
  const [bubbleVisible, setBubbleVisible] = useState(() => !isQuizMode);

  const speechSupported = isSpeechSupported();
  const latestEventKeyRef = useRef<string | number | undefined>(undefined);
  const hasAppliedInitialRef = useRef(false);
  const widgetRef = useRef<HTMLDivElement | null>(null);
  const dragOffsetRef = useRef({ x: 0, y: 0 });
  const activePointerIdRef = useRef<number | null>(null);

  useEffect(() => {
    preloadVoices();
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(VOICE_STORAGE_KEY, String(voiceEnabled));
  }, [voiceEnabled]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(COLLAPSE_STORAGE_KEY, String(collapsed));
  }, [collapsed]);

  useEffect(() => {
    if (typeof window === "undefined" || !position) return;
    window.localStorage.setItem(POSITION_STORAGE_KEY, JSON.stringify(position));
  }, [position]);

  useEffect(() => {
    if (collapsed) {
      stopSpeaking("tutor");
      setIsSpeaking(false);
    }
  }, [collapsed]);

  useEffect(() => {
    if (!onboardingContext?.isOnboardingOpen) return;

    stopSpeaking("tutor");
    setIsSpeaking(false);
    setBubbleVisible(false);
  }, [onboardingContext?.isOnboardingOpen]);

  useEffect(() => {
    stopSpeaking("tutor");
    setIsSpeaking(false);
  }, [interruptKey]);

  useEffect(() => () => stopSpeaking("tutor"), []);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const updatePositionWithinViewport = () => {
      const nextViewportMeta = getViewportMeta();
      setViewportMeta(nextViewportMeta);

      const rect = widgetRef.current?.getBoundingClientRect();
      if (!rect) return;

      const size = { width: rect.width, height: rect.height };
      setPosition((current) =>
        clampPosition(
          current ?? getDefaultPosition(size, { collapsed, mode }),
          size,
        ),
      );
    };

    const frameId = window.requestAnimationFrame(updatePositionWithinViewport);
    window.addEventListener("resize", updatePositionWithinViewport);

    return () => {
      window.cancelAnimationFrame(frameId);
      window.removeEventListener("resize", updatePositionWithinViewport);
    };
  }, [collapsed, message, mode]);

  useEffect(() => {
    if (!viewportMeta.isMobile || mode !== "quiz" || hasDraggedThisSession) return;

    const size = getEstimatedWidgetSize(collapsed, {
      isMobile: viewportMeta.isMobile,
      isShortViewport: viewportMeta.isShortViewport,
      mode,
    });

    setPosition((current) => {
      const preferred = getDefaultPosition(size, { collapsed, mode });
      if (!current) return preferred;

      const clamped = clampPosition(current, size);
      const isNearBottom = clamped.y > viewportMeta.height - size.height - 48;
      const overlapsLikelyCtaZone = clamped.y > viewportMeta.height * 0.22;
      return isNearBottom || overlapsLikelyCtaZone ? preferred : clamped;
    });
  }, [collapsed, hasDraggedThisSession, mode, viewportMeta]);

  const applyResponse = (response: TutorResponse, options?: { showBubble?: boolean }) => {
    stopSpeaking("tutor");
    setMessage(response.message);
    setEmotion(response.emotion);
    setIsSpeaking(false);
    setBubbleVisible(options?.showBubble ?? !isQuizMode);

    if (!speechSupported || !voiceEnabled || collapsed || !response.shouldSpeak || !response.message.trim()) {
      return;
    }

    speakText(response.message, i18n.language.startsWith("en") ? "en-US" : "vi-VN", {
      channel: "tutor",
      onEnd: () => setIsSpeaking(false),
      onError: () => setIsSpeaking(false),
      onStart: () => setIsSpeaking(true),
      pitch: 1,
      rate: mode === "quiz" ? 1.03 : 1,
      volume: 1,
    });
  };

  useEffect(() => {
    if (hasAppliedInitialRef.current) return;
    hasAppliedInitialRef.current = true;

    if (initialResponse.message.trim()) {
      applyResponse(initialResponse, { showBubble: !isQuizMode });
    }
  }, [initialResponse, isQuizMode]);

  useEffect(() => {
    if (!event) return;

    const resolvedKey = eventKey ?? event;
    if (latestEventKeyRef.current === resolvedKey) return;

    latestEventKeyRef.current = resolvedKey;
    applyResponse(getTutorResponseForEvent(event, t), { showBubble: !isQuizMode || event === "hint" });
  }, [event, eventKey, isQuizMode, t]);

  useEffect(() => {
    const localizedResponse = event ? getTutorResponseForEvent(event, t) : initialResponse;

    setMessage(localizedResponse.message);
    setEmotion(localizedResponse.emotion);
    setBubbleVisible(!isQuizMode || event === "hint");
    stopSpeaking("tutor");
    setIsSpeaking(false);
  }, [event, i18n.language, initialResponse, isQuizMode, t]);

  const resetPosition = () => {
    const rect = widgetRef.current?.getBoundingClientRect();
    const size = rect
      ? { width: rect.width, height: rect.height }
      : getEstimatedWidgetSize(collapsed, {
          isMobile: viewportMeta.isMobile,
          isShortViewport: viewportMeta.isShortViewport,
          mode,
        });

    setHasDraggedThisSession(false);
    setPosition(getDefaultPosition(size, { collapsed, mode }));
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (!widgetRef.current) return;

    event.preventDefault();

    const rect = widgetRef.current.getBoundingClientRect();
    dragOffsetRef.current = {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
    };
    activePointerIdRef.current = event.pointerId;
    setIsDragging(true);
    setHasDraggedThisSession(true);
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (!isDragging || activePointerIdRef.current !== event.pointerId || !widgetRef.current) return;

    event.preventDefault();

    const rect = widgetRef.current.getBoundingClientRect();
    const nextPosition = clampPosition(
      {
        x: event.clientX - dragOffsetRef.current.x,
        y: event.clientY - dragOffsetRef.current.y,
      },
      { width: rect.width, height: rect.height },
    );

    setPosition(nextPosition);
  };

  const handlePointerUp = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (activePointerIdRef.current !== event.pointerId) return;

    event.preventDefault();

    activePointerIdRef.current = null;
    setIsDragging(false);

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const handleAvatarPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!widgetRef.current) return;

    event.preventDefault();

    const rect = widgetRef.current.getBoundingClientRect();
    dragOffsetRef.current = {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
    };
    activePointerIdRef.current = event.pointerId;
    setIsDragging(true);
    setHasDraggedThisSession(true);
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handleAvatarPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || activePointerIdRef.current !== event.pointerId || !widgetRef.current) return;

    event.preventDefault();

    const rect = widgetRef.current.getBoundingClientRect();
    const nextPosition = clampPosition(
      {
        x: event.clientX - dragOffsetRef.current.x,
        y: event.clientY - dragOffsetRef.current.y,
      },
      { width: rect.width, height: rect.height },
    );

    setPosition(nextPosition);
  };

  const handleAvatarPointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current !== event.pointerId) return;

    event.preventDefault();

    activePointerIdRef.current = null;
    setIsDragging(false);

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  if (!message.trim() && !isQuizMode) return null;

  const isQuizMobile = viewportMeta.isMobile && mode === "quiz";
  const showBubble = bubbleVisible && message.trim().length > 0;
  const resolvedPosition =
    position ??
    getDefaultPosition(
      getEstimatedWidgetSize(collapsed, {
        isMobile: viewportMeta.isMobile,
        isShortViewport: viewportMeta.isShortViewport,
        mode,
      }),
      { collapsed, mode },
    );

  return (
    <div
      aria-hidden={onboardingContext?.isOnboardingOpen ? "true" : undefined}
      className={`group fixed z-[10010] ${anchorClassName} ${onboardingContext?.isOnboardingOpen ? "pointer-events-none opacity-0" : "opacity-100"}`}
      ref={widgetRef}
      style={{
        left: 0,
        top: 0,
        transform: `translate3d(${resolvedPosition.x}px, ${resolvedPosition.y}px, 0)`,
      }}
    >
      <div
        className={`flex ${
          isOnboardingMode
            ? "max-w-[min(78vw,286px)]"
            : isQuizMobile
              ? "max-w-[min(calc(100vw-20px),244px)]"
              : "max-w-[min(88vw,340px)]"
        } flex-col items-end ${collapsed ? "gap-2" : isQuizMobile ? "gap-1.5" : "gap-2.5"}`}
      >
        {!isQuizMobile ? (
          <div className="pointer-events-none flex items-center gap-2 opacity-0 transition duration-200 group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100">
            <button
              aria-label={t("tutor.dragHandleAria")}
              className={`inline-flex items-center gap-2 rounded-full border border-violet-100 bg-white/92 px-3 py-1.5 text-[11px] font-black text-violet-700 shadow-[0_10px_20px_rgba(109,40,217,0.08)] backdrop-blur transition dark:border-violet-200/12 dark:bg-slate-900/92 dark:text-violet-200 dark:shadow-[0_12px_24px_rgba(2,6,23,0.34)] ${
                isDragging ? "cursor-grabbing scale-[0.98]" : "cursor-grab hover:bg-violet-50 dark:hover:bg-slate-800"
              }`}
              onPointerCancel={handlePointerUp}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              type="button"
            >
              <Grip size={14} />
              {t("tutor.dragHandle")}
            </button>
            <button
              aria-label={t("tutor.resetPositionAria")}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-violet-100 bg-white/92 text-violet-700 shadow-[0_10px_20px_rgba(109,40,217,0.08)] transition hover:bg-violet-50 dark:border-violet-200/12 dark:bg-slate-900/92 dark:text-violet-200 dark:shadow-[0_12px_24px_rgba(2,6,23,0.34)] dark:hover:bg-slate-800"
              onClick={resetPosition}
              title={t("tutor.resetPosition")}
              type="button"
            >
              <RotateCcw size={14} />
            </button>
          </div>
        ) : null}

        {collapsed ? (
          <div className="flex items-end gap-2">
            <TutorAvatar collapsed emotion={emotion} isSpeaking={isSpeaking} size={isQuizMobile ? "compact" : "default"} />
            <div className="flex items-center gap-2 rounded-full border border-violet-200/80 bg-white/94 p-2 shadow-[0_18px_40px_rgba(109,40,217,0.14)] backdrop-blur dark:border-violet-200/12 dark:bg-slate-900/94 dark:shadow-[0_20px_42px_rgba(2,6,23,0.42)]">
              {speechSupported ? (
                <button
                  aria-label={voiceEnabled ? t("tutor.disableVoiceAria") : t("tutor.enableVoiceAria")}
                  className={`grid h-10 w-10 place-items-center rounded-full transition ${
                    voiceEnabled
                      ? "bg-[linear-gradient(135deg,#8b5cf6,#6d28d9)] text-white shadow-[0_12px_24px_rgba(124,58,237,0.28)]"
                      : "bg-slate-200 text-slate-800 shadow-none hover:bg-slate-300 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                  }`}
                  onClick={() => {
                    if (voiceEnabled) {
                      stopSpeaking("tutor");
                      setIsSpeaking(false);
                    }
                    setVoiceEnabled((current) => !current);
                  }}
                  title={voiceEnabled ? t("tutor.disableVoice") : t("tutor.enableVoice")}
                  type="button"
                >
                  {voiceEnabled ? <Volume2 size={17} /> : <VolumeX size={17} />}
                </button>
              ) : null}
              <button
                aria-label={t("tutor.expandAria")}
                className="grid h-10 w-10 place-items-center rounded-full border border-violet-200/90 bg-white text-violet-700 shadow-[0_10px_24px_rgba(109,40,217,0.12)] transition hover:bg-violet-50 dark:border-violet-200/12 dark:bg-slate-900 dark:text-violet-200 dark:shadow-[0_12px_26px_rgba(2,6,23,0.36)] dark:hover:bg-slate-800"
                onClick={() => setCollapsed(false)}
                title={t("tutor.expand")}
                type="button"
              >
                <Maximize2 size={16} />
              </button>
            </div>
          </div>
        ) : (
          <div className={`flex w-full flex-col items-end ${isOnboardingMode ? "gap-1.5" : "gap-2"}`}>
            <div className={`flex items-start ${isOnboardingMode ? "gap-1.5" : "gap-2"}`}>
              <div
                className={`pointer-events-none ${
                  !showBubble
                    ? "min-h-0 min-w-0"
                    : isOnboardingMode
                    ? "min-h-[40px] min-w-[34px]"
                    : isQuizMobile
                      ? "min-h-[24px] min-w-[18px]"
                      : "min-h-[44px] min-w-[44px]"
                }`}
              />
              <div className="relative">
                <TutorBubble
                  compact={mode === "quiz"}
                  mobileCompact={isQuizMobile}
                  message={message}
                  minimal={isOnboardingMode}
                  showLabel={!isOnboardingMode}
                  visible={showBubble}
                />
              </div>
              <div className={`flex flex-col items-center ${isOnboardingMode ? "gap-1.5 pt-0.5" : isQuizMobile ? "gap-0 pt-1" : "gap-1.5 pt-1"}`}>
                {speechSupported ? (
                  <button
                    aria-label={voiceEnabled ? t("tutor.disableVoiceAria") : t("tutor.enableVoiceAria")}
                    className={`grid ${isOnboardingMode ? "h-9 w-9" : isQuizMobile ? "h-9 w-9" : "h-10 w-10"} place-items-center rounded-full transition ${
                      voiceEnabled
                        ? "bg-[linear-gradient(135deg,#8b5cf6,#6d28d9)] text-white shadow-[0_12px_24px_rgba(124,58,237,0.24)] hover:brightness-105"
                        : "bg-white text-slate-800 shadow-[0_10px_20px_rgba(15,23,42,0.08)] hover:bg-slate-50 dark:bg-slate-900 dark:text-slate-100 dark:shadow-[0_12px_24px_rgba(2,6,23,0.34)] dark:hover:bg-slate-800"
                    }`}
                    onClick={() => {
                      if (voiceEnabled) {
                        stopSpeaking("tutor");
                        setIsSpeaking(false);
                      }
                      setVoiceEnabled((current) => !current);
                    }}
                    title={voiceEnabled ? t("tutor.disableVoice") : t("tutor.enableVoice")}
                    type="button"
                  >
                    {voiceEnabled ? <Volume2 size={isOnboardingMode || isQuizMobile ? 15 : 16} /> : <VolumeX size={isOnboardingMode || isQuizMobile ? 15 : 16} />}
                  </button>
                ) : null}
                {!isQuizMobile ? (
                  <div className="flex items-center gap-1 rounded-full border border-violet-200/70 bg-white/94 p-1 shadow-[0_10px_24px_rgba(109,40,217,0.12)] backdrop-blur dark:border-violet-200/12 dark:bg-slate-900/94 dark:shadow-[0_12px_24px_rgba(2,6,23,0.34)]">
                    <button
                      aria-label={t("tutor.resetPositionAria")}
                      className="grid h-8 w-8 place-items-center rounded-full text-violet-500 transition hover:bg-violet-50 dark:text-violet-300 dark:hover:bg-slate-800"
                      onClick={resetPosition}
                      title={t("tutor.resetPosition")}
                      type="button"
                    >
                      <RotateCcw size={14} />
                    </button>
                    <button
                      aria-label={t("tutor.collapseAria")}
                      className="grid h-8 w-8 place-items-center rounded-full text-violet-600 transition hover:bg-violet-50 dark:text-violet-200 dark:hover:bg-slate-800"
                      onClick={() => setCollapsed(true)}
                      title={t("tutor.collapse")}
                      type="button"
                    >
                      <Minimize2 size={14} />
                    </button>
                  </div>
                ) : null}
              </div>
            </div>

            <div
              className={`relative z-10 ${
                !showBubble
                  ? isQuizMobile
                    ? "mr-4"
                    : "mr-6"
                  : isOnboardingMode
                    ? "-mt-7 mr-4"
                    : isQuizMobile
                      ? "-mt-1 mr-4"
                    : "-mt-5 mr-9"
              }`}
              onPointerCancel={handleAvatarPointerUp}
              onPointerDown={handleAvatarPointerDown}
              onPointerMove={handleAvatarPointerMove}
              onPointerUp={handleAvatarPointerUp}
              style={{ touchAction: "none" }}
            >
              <TutorAvatar
                emotion={emotion}
                isSpeaking={isSpeaking}
                live2dActive={!onboardingContext?.isOnboardingOpen}
                showBadge={!isOnboardingMode}
                size={isQuizMobile ? "compact" : "default"}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
