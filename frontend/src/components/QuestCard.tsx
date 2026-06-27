import type { LucideIcon } from "lucide-react";
import { CheckCircle2 } from "lucide-react";
import type { ReactNode } from "react";
import { ProgressBar } from "./ProgressBar";
import { TextClamp } from "./TextClamp";

type QuestCardProps = {
  icon: LucideIcon;
  title: string;
  description: string;
  progress: number;
  target: number;
  reward?: string;
  rewardXp?: number;
  rewardCoins?: number;
  aiGenerated?: boolean;
  generatedReason?: string;
  completed?: boolean;
  footer?: ReactNode;
};

export function QuestCard({
  icon: Icon,
  title,
  description,
  progress,
  target,
  reward = "",
  rewardXp = 0,
  rewardCoins = 0,
  aiGenerated = false,
  generatedReason = "",
  completed = false,
  footer = null,
}: QuestCardProps) {
  const rewardLabel = rewardXp > 0 || rewardCoins > 0 ? `+${rewardXp} XP${rewardCoins > 0 ? ` \u00b7 +${rewardCoins} coin` : ""}` : reward;
  return (
    <article className="flex h-full flex-col rounded-2xl border border-border bg-card p-4 text-card-foreground transition hover:-translate-y-0.5 hover:shadow-soft">
      <div className="flex flex-1 gap-4">
        <div className="grid h-12 w-12 place-items-center rounded-2xl bg-muted text-primary">
          <Icon size={24} />
        </div>
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <TextClamp as="h3" className="text-base font-bold text-foreground" lines={2} title={title}>
                  {title}
                </TextClamp>
                {aiGenerated ? (
                  <span className="inline-flex shrink-0 items-center rounded-full border border-violet-300/60 bg-violet-500/10 px-2.5 py-1 text-[11px] font-black uppercase tracking-[0.08em] text-violet-700 dark:border-violet-300/20 dark:text-violet-300">
                    AI tạo
                  </span>
                ) : null}
              </div>
            </div>
            {completed && <CheckCircle2 className="shrink-0 text-emerald-500" size={20} />}
          </div>
          <TextClamp className="mt-1 text-sm leading-6 text-muted-foreground" lines={1} title={description}>
            {description}
          </TextClamp>
          {generatedReason ? (
            <TextClamp className="mt-2 text-xs font-semibold leading-5 text-violet-700 dark:text-violet-300" lines={2} title={generatedReason}>
              {generatedReason}
            </TextClamp>
          ) : null}
          <div className="mt-4 flex items-center gap-3">
            <span className="shrink-0 whitespace-nowrap text-sm font-semibold tabular-nums text-foreground">
              {progress}/{target}
            </span>
            <ProgressBar value={progress} max={target} className="flex-1" />
          </div>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <TextClamp className="min-w-0 flex-1 text-sm font-semibold text-brand-700" lines={1} title={rewardLabel}>
          {rewardLabel}
        </TextClamp>
        {footer ? <div className="ml-auto flex max-w-full flex-wrap items-center justify-end gap-3">{footer}</div> : null}
      </div>
    </article>
  );
}
