type UserAvatarProps = {
  avatar?: string;
  avatarUrl?: string;
  name?: string;
  className?: string;
  textClassName?: string;
};

function buildInitials(name: string) {
  const initials = name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
  return initials || "SL";
}

export function UserAvatar({ avatar, avatarUrl, name = "Study Learner", className = "", textClassName = "" }: UserAvatarProps) {
  const fallback = avatar?.trim() || buildInitials(name);

  if (avatarUrl?.trim()) {
    return (
      <div className={`overflow-hidden ${className}`}>
        <img alt={name} className="h-full w-full object-cover" src={avatarUrl} />
      </div>
    );
  }

  return (
    <div className={className}>
      <span className={textClassName}>{fallback}</span>
    </div>
  );
}
