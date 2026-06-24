import { Bot } from "lucide-react";
import { TextClamp } from "./TextClamp";

type AiSuggestionCardProps = {
  suggestions: string[];
  summary: string;
  title: string;
};

export function AiSuggestionCard({ suggestions, summary, title }: AiSuggestionCardProps) {
  return (
    <div className="rounded-[1.5rem] border border-border/70 bg-card/92 p-4 text-card-foreground shadow-soft">
      <div className="flex items-start gap-3">
        <div className="primary-soft grid h-10 w-10 shrink-0 place-items-center rounded-2xl text-brand-700 dark:text-violet-200">
          <Bot size={18} />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-black text-foreground">{title}</p>
          <TextClamp className="mt-1 text-sm leading-6 text-muted-foreground" lines={2} title={summary}>
            {summary}
          </TextClamp>
        </div>
      </div>

      {suggestions.length > 0 ? (
        <div className="mt-4 space-y-2">
          {suggestions.slice(0, 3).map((item, index) => (
            <div className="flex items-start gap-3 rounded-2xl bg-muted/45 px-3 py-3" key={`${index}-${item}`}>
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-background text-[11px] font-black text-foreground">
                {index + 1}
              </span>
              <TextClamp className="min-w-0 text-sm font-semibold leading-6 text-foreground" lines={2} title={item}>
                {item}
              </TextClamp>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
