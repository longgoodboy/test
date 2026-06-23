import type { HTMLAttributes, ReactNode } from "react";

type TextClampProps = {
  as?: "p" | "span" | "div" | "h1" | "h2" | "h3" | "h4";
  children: ReactNode;
  className?: string;
  lines?: 1 | 2 | 3 | 4;
  title?: string;
} & HTMLAttributes<HTMLElement>;

export function TextClamp({
  as = "p",
  children,
  className = "",
  lines = 2,
  title,
  ...props
}: TextClampProps) {
  const Component = as;
  const clampClass =
    lines === 1 ? "line-clamp-1" : lines === 2 ? "line-clamp-2" : lines === 3 ? "line-clamp-3" : "line-clamp-4";

  return (
    <Component className={`${clampClass} ${className}`.trim()} title={title} {...props}>
      {children}
    </Component>
  );
}
