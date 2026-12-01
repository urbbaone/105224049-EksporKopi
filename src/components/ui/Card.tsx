import { cn } from "./cn";

export function Card({
  as: Tag = "div",
  className,
  children,
}: {
  as?: "div" | "article" | "section" | "li";
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Tag className={cn("rounded-card border border-line bg-card", className)}>{children}</Tag>
  );
}
