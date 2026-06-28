import { AnimatePresence, motion } from "framer-motion";
import { useTranslation } from "react-i18next";

type TutorBubbleProps = {
  compact?: boolean;
  message: string;
  minimal?: boolean;
  mobileCompact?: boolean;
  showLabel?: boolean;
  visible?: boolean;
};

export function TutorBubble({
  compact = false,
  message,
  minimal = false,
  mobileCompact = false,
  showLabel = true,
  visible = true,
}: TutorBubbleProps) {
  const { t } = useTranslation();

  if (!message.trim()) return null;

  return (
    <AnimatePresence initial={false} mode="wait">
      {visible ? (
        <motion.div
          animate={{ opacity: 1, y: 0, scale: 1 }}
          className={`relative rounded-[1.5rem] border border-white/55 bg-[linear-gradient(180deg,rgba(255,255,255,0.90),rgba(248,245,255,0.82))] text-slate-900 shadow-[0_18px_36px_rgba(109,40,217,0.08)] backdrop-blur-xl dark:border-violet-200/12 dark:bg-[linear-gradient(180deg,rgba(15,23,42,0.96),rgba(30,41,59,0.94))] dark:text-slate-100 dark:shadow-[0_22px_46px_rgba(2,6,23,0.40)] ${
            minimal
              ? "max-w-[190px] px-3.5 py-3 text-[12px] sm:max-w-[210px]"
              : mobileCompact
                ? "max-w-[176px] px-3 py-2.5 text-[12px] sm:max-w-[228px]"
              : compact
                ? "max-w-[188px] px-3 py-2.5 text-[12px] sm:max-w-[208px]"
                : "max-w-[260px] px-4 py-3.5 text-sm sm:max-w-[280px]"
          }`}
          exit={{ opacity: 0, y: 8, scale: 0.98 }}
          initial={{ opacity: 0, y: 10, scale: 0.98 }}
          key={message}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        >
          <div
            className={`absolute bottom-[-7px] h-4 w-4 rotate-45 rounded-[0.4rem] border-r border-b border-white/55 bg-[rgba(249,246,255,0.88)] dark:border-violet-200/12 dark:bg-slate-800 ${
              minimal ? "right-7" : mobileCompact ? "right-7" : "right-10"
            }`}
          />
          {showLabel ? (
            <p className="inline-flex rounded-full bg-white/70 px-2.5 py-1 text-[10px] font-black uppercase tracking-[0.14em] text-violet-700 backdrop-blur-sm dark:bg-violet-400/12 dark:text-violet-200">
              {t("tutor.label")}
            </p>
          ) : null}
          <p
            className={`${showLabel ? "mt-2" : ""} font-semibold text-slate-800 dark:text-slate-100 ${
              minimal ? "leading-5" : mobileCompact ? "leading-5" : compact ? "leading-5" : "leading-6"
            }`}
          >
            {message}
          </p>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
