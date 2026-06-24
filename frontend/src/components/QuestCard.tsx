import type { LucideIcon } from "lucide-react";
import { CheckCircle2 } from "lucide-react";
import { ProgressBar } from "./ProgressBar";
import { TextClamp } from "./TextClamp";

type QuestCardProps = {
  icon: LucideIcon;
  title: string;
  description: string;
  progress: number;
  target: number;
  reward: string;
  completed?: boolean;
};

export function QuestCard({
  icon: Icon,
  title,
  description,
  progress,
  target,
  reward,
  completed = false,
}: QuestCardProps) {
  return (
    <article className="rounded-2xl border border-border bg-card p-4 text-card-foreground transition hover:-translate-y-0.5 hover:shadow-soft">
      <div className="flex gap-4">
        <div className="grid h-12 w-12 place-items-center rounded-2xl bg-muted text-primary">
          <Icon size={24} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <TextClamp as="h3" className="text-base font-bold text-foreground" lines={2} title={title}>
              {title}
            </TextClamp>
            {completed && <CheckCircle2 className="shrink-0 text-emerald-500" size={20} />}
          </div>
          <TextClamp className="mt-1 text-sm leading-6 text-muted-foreground" lines={1} title={description}>
            {description}
          </TextClamp>
          <div className="mt-4 flex items-center gap-3">
            <span className="shrink-0 whitespace-nowrap text-sm font-semibold tabular-nums text-foreground">
              {progress}/{target}
            </span>
            <ProgressBar value={progress} max={target} className="flex-1" />
          </div>
          <TextClamp className="mt-3 text-sm font-semibold text-brand-700" lines={1} title={reward}>
            {reward}
          </TextClamp>
        </div>
      </div>
    </article>
  );
}
