import { motion } from "framer-motion";
import type { BuddyAccent, BuddyMood, BuddyVariant } from "./BuddyModel";

type BuddyStageVariant = "card" | "room";

type Buddy3DStageProps = {
  accent?: BuddyAccent | string;
  className?: string;
  fallbackEmoji?: string;
  fallbackImage?: string;
  gradient?: string;
  isHovered?: boolean;
  mood?: BuddyMood | string;
  selected?: boolean;
  stageVariant?: BuddyStageVariant;
  size?: BuddyStageVariant;
  variant?: BuddyVariant;
};

const accentTheme: Record<BuddyAccent, { frame: string; glow: string; panel: string; sparkle: string }> = {
  amber: { frame: "from-amber-200 via-amber-100 to-orange-100 dark:from-amber-400/35 dark:via-slate-800 dark:to-orange-400/25", glow: "rgba(245,158,11,0.22)", panel: "bg-amber-100/70 dark:bg-amber-300/10", sparkle: "#f59e0b" },
  cyan: { frame: "from-cyan-200 via-cyan-100 to-sky-100 dark:from-cyan-400/35 dark:via-slate-800 dark:to-sky-400/25", glow: "rgba(56,189,248,0.2)", panel: "bg-cyan-100/70 dark:bg-cyan-300/10", sparkle: "#38bdf8" },
  emerald: { frame: "from-emerald-200 via-emerald-100 to-teal-100 dark:from-emerald-400/35 dark:via-slate-800 dark:to-teal-400/25", glow: "rgba(16,185,129,0.2)", panel: "bg-emerald-100/70 dark:bg-emerald-300/10", sparkle: "#10b981" },
  indigo: { frame: "from-indigo-200 via-indigo-100 to-blue-100 dark:from-indigo-400/35 dark:via-slate-800 dark:to-blue-400/25", glow: "rgba(37,99,235,0.2)", panel: "bg-indigo-100/70 dark:bg-indigo-300/10", sparkle: "#2563eb" },
  rose: { frame: "from-rose-200 via-rose-100 to-pink-100 dark:from-rose-400/35 dark:via-slate-800 dark:to-pink-400/25", glow: "rgba(219,39,119,0.2)", panel: "bg-rose-100/70 dark:bg-rose-300/10", sparkle: "#db2777" },
  violet: { frame: "from-violet-200 via-violet-100 to-fuchsia-100 dark:from-violet-400/35 dark:via-slate-800 dark:to-fuchsia-400/25", glow: "rgba(168,85,247,0.2)", panel: "bg-violet-100/70 dark:bg-violet-300/10", sparkle: "#a855f7" },
  yellow: { frame: "from-yellow-200 via-yellow-100 to-orange-50 dark:from-yellow-400/35 dark:via-slate-800 dark:to-orange-300/25", glow: "rgba(234,179,8,0.22)", panel: "bg-yellow-100/70 dark:bg-yellow-300/10", sparkle: "#eab308" },
  stone: { frame: "from-stone-300 via-stone-200 to-stone-100 dark:from-stone-500/35 dark:via-slate-800 dark:to-stone-400/25", glow: "rgba(120,113,108,0.22)", panel: "bg-stone-200/70 dark:bg-stone-300/10", sparkle: "#78716c" },
};

const moodLabel: Record<BuddyMood, string> = {
  calm: "Calm mode",
  excited: "Excited",
  focus: "Focus mode",
  happy: "Happy vibe",
  idle: "Ready",
  levelUp: "Level up",
  thinking: "Thinking",
};

function resolveAccent(accent: Buddy3DStageProps["accent"]): BuddyAccent {
  return accent && accent in accentTheme ? (accent as BuddyAccent) : "cyan";
}

function resolveMood(mood: Buddy3DStageProps["mood"]): BuddyMood {
  return mood && mood in moodLabel ? (mood as BuddyMood) : "idle";
}

function renderSparkles(color: string, amount: number) {
  return Array.from({ length: amount }).map((_, index) => {
    const left = 10 + ((index * 17) % 78);
    const top = 12 + ((index * 23) % 68);
    const size = 4 + (index % 4);

    return (
      <span
        className="absolute rounded-full bg-white/80 shadow-[0_0_16px_currentColor] dark:bg-current/58"
        key={`${left}-${top}-${size}`}
        style={{
          color,
          height: size,
          left: `${left}%`,
          opacity: 0.7,
          top: `${top}%`,
          width: size,
        }}
      />
    );
  });
}

export function Buddy3DStage({
  accent = "cyan",
  className = "",
  fallbackEmoji,
  fallbackImage,
  gradient = "from-cyan-50 via-white to-sky-50 dark:from-slate-900 dark:via-slate-800 dark:to-slate-800",
  isHovered = false,
  mood = "idle",
  selected = false,
  stageVariant,
  size = "card",
  variant = "chasam",
}: Buddy3DStageProps) {
  const safeAccent = resolveAccent(accent);
  const safeMood = resolveMood(mood);
  const resolvedStageVariant = stageVariant ?? size;
  const isRoom = resolvedStageVariant === "room";
  const stageGradient = isRoom
    ? "from-rose-50 via-white to-cyan-50 dark:from-slate-950 dark:via-slate-900 dark:to-slate-800"
    : `${gradient} dark:from-slate-950 dark:via-slate-900 dark:to-slate-800`;
  const theme = accentTheme[safeAccent];
  const sparkleCount = safeMood === "levelUp" ? 18 : safeMood === "happy" ? 12 : safeMood === "thinking" ? 7 : safeMood === "focus" ? 8 : 5;
  const imageSize = isRoom ? "h-[260px] w-[200px] sm:h-[320px] sm:w-[240px] xl:h-[360px] xl:w-[280px]" : "h-[160px] w-[160px]";
  const wrapperHeight = isRoom ? "h-[380px] sm:h-[460px] xl:h-[540px]" : "h-[194px]";
  const portraitShell = isRoom ? "rounded-[2rem] p-4 xl:rounded-[2.4rem] xl:p-5" : "rounded-[2rem] p-3";
  const emojiSize = isRoom ? "text-[9rem]" : "text-[4.5rem]";
  const uplift = selected ? -6 : isHovered ? -4 : 0;
  const showStageEffects = isRoom;

  return (
    <div
      className={`${wrapperHeight} relative overflow-hidden rounded-[1.5rem] border border-border/80 bg-gradient-to-br ${stageGradient} ${className}`}
    >
      {showStageEffects ? (
        <>
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(255,255,255,0.85),transparent_58%)] dark:bg-[radial-gradient(circle_at_top,rgba(148,163,184,0.1),transparent_60%)]" />
          <div
            className="absolute left-1/2 top-10 h-36 w-36 -translate-x-1/2 rounded-full blur-3xl"
            style={{ background: theme.glow }}
          />
          <div className="pointer-events-none absolute inset-0">{renderSparkles(theme.sparkle, sparkleCount)}</div>
        </>
      ) : null}

      <div className="absolute left-4 top-3 z-10 rounded-full border border-border/70 bg-card/90 px-3 py-1 text-[11px] font-black uppercase tracking-[0.14em] text-muted-foreground shadow-sm">
        {moodLabel[safeMood]}
      </div>

      <div className="relative z-10 flex h-full items-end justify-center px-4 pb-5 pt-14 md:px-6">
        <motion.div
          animate={{
            rotate: safeMood === "thinking" ? -4 : safeMood === "levelUp" ? [0, -2, 2, 0] : 0,
            scale: safeMood === "levelUp" ? [1, 1.03, 1] : safeMood === "happy" ? [1, 1.015, 1] : 1,
            y: safeMood === "happy" ? [uplift, uplift - 6, uplift] : safeMood === "levelUp" ? [uplift, uplift - 12, uplift] : uplift,
          }}
          className={`relative bg-gradient-to-b ${theme.frame} ${portraitShell}`}
          transition={{ duration: safeMood === "levelUp" ? 1.4 : 3.6, ease: "easeInOut", repeat: Infinity, repeatDelay: 0.8 }}
        >
          {showStageEffects ? <div className={`absolute inset-3 rounded-[inherit] ${theme.panel} blur-2xl`} /> : null}
          <div className="relative overflow-hidden rounded-[inherit] border border-border/80 bg-card/85 shadow-inner dark:bg-slate-950/78">
            {fallbackImage ? (
              <img alt={`${variant} buddy 2D`} className={`${imageSize} object-cover object-top`} src={fallbackImage} />
            ) : (
              <div className={`${imageSize} grid place-items-center bg-card/90 text-foreground ${emojiSize}`}>
                <span aria-hidden>{fallbackEmoji ?? "✨"}</span>
              </div>
            )}
          </div>
          {showStageEffects ? <div className="absolute -bottom-3 left-1/2 h-6 w-[72%] -translate-x-1/2 rounded-full bg-slate-300/35 blur-md" /> : null}
        </motion.div>
      </div>
    </div>
  );
}
