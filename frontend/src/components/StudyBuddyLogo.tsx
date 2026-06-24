import studyBuddyLogo from "../assets/study-buddy-logo.png";

type StudyBuddyLogoProps = {
  compact?: boolean;
  className?: string;
};

export function StudyBuddyLogo({ compact = false, className = "" }: StudyBuddyLogoProps) {
  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <div className="relative grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-[1.2rem] bg-card shadow-[0_14px_35px_rgba(124,58,237,0.22)] ring-1 ring-white/8">
        <img
          alt="Buddy Study"
          className="h-full w-full select-none object-cover object-top scale-[1.08]"
          draggable={false}
          loading="eager"
          src={studyBuddyLogo}
        />
      </div>
      {!compact ? (
        <div className="min-w-0">
          <h1 className="text-[1.6rem] font-black leading-none text-foreground">
            Buddy <span className="text-violet-400">Study</span>
          </h1>
        </div>
      ) : null}
    </div>
  );
}
