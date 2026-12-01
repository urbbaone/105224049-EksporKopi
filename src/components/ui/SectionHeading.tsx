import { cn } from "./cn";

export function SectionHeading({
  eyebrow,
  title,
  lede,
  align = "left",
  as: Tag = "h2",
  className,
  titleClassName,
}: {
  eyebrow?: string;
  title: string;
  lede?: string;
  align?: "left" | "center";
  as?: "h1" | "h2";
  className?: string;
  /** Overrides the default heading size, e.g. for a half-width hero column. */
  titleClassName?: string;
}) {
  return (
    <header className={cn(align === "center" && "mx-auto text-center", "max-w-2xl", className)}>
      {eyebrow && (
        <p className="mb-3 text-sm font-medium text-cherry">
          {eyebrow}
        </p>
      )}
      <Tag
        className={cn(
          "font-serif font-medium leading-[1.1] tracking-tight",
          titleClassName ?? (Tag === "h1" ? "text-4xl sm:text-5xl lg:text-6xl" : "text-3xl sm:text-4xl"),
        )}
      >
        {title}
      </Tag>
      {lede && <p className="mt-4 text-lg leading-relaxed text-ink-soft">{lede}</p>}
    </header>
  );
}
