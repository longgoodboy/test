import { Bot } from "lucide-react";
import { motion } from "framer-motion";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Live2DBuddyCanvas } from "../buddy/Live2DBuddyCanvas";
import type { TutorEmotion } from "./tutorTypes";

type TutorAvatarProps = {
  collapsed?: boolean;
  emotion: TutorEmotion;
  isSpeaking?: boolean;
  live2dActive?: boolean;
  preferStatic?: boolean;
  reducedMotion?: boolean;
  showBadge?: boolean;
  size?: "default" | "compact";
};

const TUTOR_MODEL_URL = "/live2d/open-llm-vtuber-default/runtime/mao_pro.model3.json";
const TUTOR_FALLBACK_IMAGE = "/live2d/open-llm-vtuber-default/runtime/mao_pro.4096/texture_00.png";

const EMOTION_EXPRESSION_MAP: Record<TutorEmotion, string> = {
  idle: "exp_01",
  happy: "exp_04",
  thinking: "exp_02",
  encourage: "exp_07",
  speaking: "exp_08",
};

const EMOTION_MOTION_MAP: Record<TutorEmotion, number> = {
  idle: 0,
  happy: 3,
  thinking: 1,
  encourage: 4,
  speaking: 5,
};

export function TutorAvatar({
  collapsed = false,
  emotion,
  isSpeaking = false,
  live2dActive = true,
  preferStatic = false,
  reducedMotion = false,
  showBadge = true,
  size = "default",
}: TutorAvatarProps) {
  const { t } = useTranslation();
  const resolvedEmotion = isSpeaking ? "speaking" : emotion;
  const isCompact = size === "compact";
  const canvasLayout = useMemo(
    () => ({ scale: isCompact ? 0.116 : 0.12, x: 0.5, y: isCompact ? 0.615 : 0.62 }),
    [isCompact],
  );

  const renderStaticAvatar = collapsed || preferStatic;

  return (
    <motion.div
      animate={
        reducedMotion
          ? { opacity: 1, scale: 1, y: 0 }
          : {
              scale: isSpeaking ? 1.02 : 1,
              y: isSpeaking ? [0, -2, 0] : [0, -1.5, 0],
            }
      }
      className={`relative overflow-visible ${
        collapsed
          ? isCompact
            ? "h-[76px] w-[76px]"
            : "h-[88px] w-[88px]"
          : isCompact
            ? "h-[82px] w-[70px] sm:h-[124px] sm:w-[106px] lg:h-[154px] lg:w-[132px]"
            : "h-[116px] w-[98px] sm:h-[156px] sm:w-[134px] lg:h-[176px] lg:w-[148px]"
      }`}
      transition={reducedMotion ? { duration: 0.18, ease: "easeOut" } : { duration: 2.1, ease: "easeInOut", repeat: Number.POSITIVE_INFINITY }}
    >
      <div className="pointer-events-none absolute inset-x-2 bottom-3 top-5 rounded-full bg-[radial-gradient(circle,rgba(168,139,250,0.20),rgba(196,181,253,0.10)_42%,transparent_72%)] blur-2xl dark:bg-[radial-gradient(circle,rgba(139,92,246,0.22),rgba(76,29,149,0.08)_46%,transparent_74%)]" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 mx-auto h-[78%] w-[82%] rounded-[2rem] bg-[linear-gradient(180deg,rgba(255,255,255,0.42),rgba(244,238,255,0.14)_55%,transparent)] dark:bg-[linear-gradient(180deg,rgba(148,163,184,0.08),rgba(15,23,42,0.02)_55%,transparent)]" />
      {!renderStaticAvatar ? (
        <Live2DBuddyCanvas
          className="relative z-10 h-full w-full"
          enableMotion={false}
          expressionId={EMOTION_EXPRESSION_MAP[resolvedEmotion]}
          fallbackImage={TUTOR_FALLBACK_IMAGE}
          isActive={live2dActive}
          layout={canvasLayout}
          modelLabel={t("tutor.modelLabel")}
          modelUrl={TUTOR_MODEL_URL}
          motionIndex={EMOTION_MOTION_MAP[resolvedEmotion]}
          motionNonce={isSpeaking ? 1 : 0}
        />
      ) : (
        <div className={`relative z-10 grid place-items-center border border-violet-200/80 bg-[linear-gradient(180deg,rgba(255,255,255,0.98),rgba(244,238,255,0.96))] shadow-[0_18px_40px_rgba(109,40,217,0.16)] dark:border-violet-200/14 dark:bg-[linear-gradient(180deg,rgba(30,41,59,0.98),rgba(15,23,42,0.98))] dark:shadow-[0_20px_44px_rgba(2,6,23,0.40)] ${
          preferStatic ? "h-[60px] w-[60px] rounded-2xl" : "h-full w-full rounded-full"
        }`}>
          <img alt={t("tutor.avatarAlt")} className="h-[85%] w-[85%] object-contain" src={TUTOR_FALLBACK_IMAGE} />
        </div>
      )}

      {!renderStaticAvatar && showBadge ? (
        <div className="absolute bottom-1 left-1/2 z-20 inline-flex -translate-x-1/2 items-center gap-1 rounded-full border border-violet-200/70 bg-white/92 px-2 py-1 text-[10px] font-black uppercase tracking-[0.14em] text-violet-700 shadow-[0_10px_20px_rgba(109,40,217,0.10)] backdrop-blur dark:border-violet-200/12 dark:bg-slate-900/92 dark:text-violet-200 dark:shadow-[0_12px_24px_rgba(2,6,23,0.36)]">
          <Bot size={12} />
          {t("tutor.label")}
        </div>
      ) : null}
    </motion.div>
  );
}
