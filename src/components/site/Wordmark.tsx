import { cn } from "@/src/components/ui";

/** Text wordmark with a simple coffee-bean mark. Swap for the client's logo when supplied. */
export function Wordmark({ inverse = false }: { inverse?: boolean }) {
  return (
    <span className={cn("flex items-center gap-2.5", inverse ? "text-paper" : "text-ink")}>
      <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true">
        <ellipse cx="12" cy="12" rx="7" ry="10" fill="currentColor" transform="rotate(30 12 12)" />
        <path
          d="M8.5 5.5c3 3 3.5 9 7 13"
          fill="none"
          stroke={inverse ? "var(--color-ink)" : "var(--color-paper)"}
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>
      <span className="whitespace-nowrap font-serif text-lg font-medium leading-none tracking-tight">
        Nusantara<span className={inverse ? "text-paper/60" : "text-ink-muted"}> Coffee</span>
      </span>
    </span>
  );
}
