import { Loader2, Volume2, VolumeX } from "lucide-react";
import type { ReactNode } from "react";

type QuizSpeechButtonProps = {
  disabled?: boolean;
  isSpeaking?: boolean;
  onClick: () => void;
  title: string;
};

export function QuizSpeechButton({ disabled = false, isSpeaking = false, onClick, title }: QuizSpeechButtonProps) {
  let icon: ReactNode = <Volume2 size={16} />;
  if (disabled) {
    icon = <VolumeX size={16} />;
  } else if (isSpeaking) {
    icon = <Loader2 className="animate-spin" size={16} />;
  }

  return (
    <button
      aria-label={title}
      className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl border transition ${
        disabled
          ? "cursor-not-allowed border-border/60 bg-muted/60 text-muted-foreground/70"
          : "border-border/80 bg-card/90 text-muted-foreground hover:border-primary/35 hover:bg-muted hover:text-foreground"
      }`}
      disabled={disabled}
      onClick={onClick}
      title={title}
      type="button"
    >
      {icon}
    </button>
  );
}
