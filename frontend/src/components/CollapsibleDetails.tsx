import { ChevronDown } from "lucide-react";
import { useState, type ReactNode } from "react";

type CollapsibleDetailsProps = {
  children: ReactNode;
  defaultOpen?: boolean;
  description?: string;
  title: string;
};

export function CollapsibleDetails({ children, defaultOpen = false, description, title }: CollapsibleDetailsProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  return (
    <section className="rounded-[1.4rem] border border-border/70 bg-card/90 shadow-soft">
      <button
        aria-expanded={isOpen}
        className="flex w-full items-center justify-between gap-3 px-4 py-4 text-left"
        onClick={() => setIsOpen((current) => !current)}
        type="button"
      >
        <div className="min-w-0">
          <p className="text-sm font-black text-foreground">{title}</p>
          {description ? <p className="mt-1 text-xs font-semibold text-muted-foreground">{description}</p> : null}
        </div>
        <ChevronDown className={`shrink-0 text-muted-foreground transition ${isOpen ? "rotate-180" : ""}`} size={18} />
      </button>
      {isOpen ? <div className="border-t border-border/60 px-4 py-4">{children}</div> : null}
    </section>
  );
}
