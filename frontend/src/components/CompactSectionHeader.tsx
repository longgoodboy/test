import type { ReactNode } from "react";
import { TextClamp } from "./TextClamp";

type CompactSectionHeaderProps = {
  action?: ReactNode;
  description?: string;
  eyebrow?: string;
  title: string;
};

export function CompactSectionHeader({ action, description, eyebrow, title }: CompactSectionHeaderProps) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        {eyebrow ? <p className="text-[11px] font-black uppercase tracking-[0.12em] text-muted-foreground">{eyebrow}</p> : null}
        <h2 className="mt-1 text-xl font-black text-foreground sm:text-2xl">{title}</h2>
        {description ? (
          <TextClamp className="mt-1 text-sm font-semibold leading-6 text-muted-foreground" lines={1} title={description}>
            {description}
          </TextClamp>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
