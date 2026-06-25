import { memo } from "react";

type BadgeListProps = {
  emptyLabel: string;
  items: string[];
  limit?: number;
  tone?: "neutral" | "strong" | "weak";
};

const toneClass = {
  neutral: "bg-muted text-foreground",
  strong: "success-soft text-emerald-700 dark:text-emerald-200",
  weak: "warning-soft text-orange-700 dark:text-orange-200",
} as const;

function BadgeListComponent({ emptyLabel, items, limit = 4, tone = "neutral" }: BadgeListProps) {
  if (items.length === 0) {
    return <p className="text-sm font-semibold text-muted-foreground">{emptyLabel}</p>;
  }

  const visible = items.slice(0, limit);
  const hiddenCount = Math.max(0, items.length - visible.length);

  return (
    <div className="flex flex-wrap gap-2">
      {visible.map((item) => (
        <span className={`max-w-full rounded-full px-3 py-1.5 text-sm font-bold ${toneClass[tone]}`} key={item} title={item}>
          <span className="line-clamp-1">{item}</span>
        </span>
      ))}
      {hiddenCount > 0 ? <span className="rounded-full bg-muted px-3 py-1.5 text-sm font-bold text-muted-foreground">+{hiddenCount}</span> : null}
    </div>
  );
}

export const BadgeList = memo(BadgeListComponent);
