import Link from "next/link";
import { href, type Locale } from "@/src/i18n/config";
import type { Dictionary } from "@/src/i18n/dictionaries";
import type { Coffee } from "@/src/content/coffees";
import { StatusPill, cn } from "@/src/components/ui";
import { OriginVisual } from "./OriginArt";

export function CoffeeCard({
  coffee,
  lang,
  dict,
  className,
}: {
  coffee: Coffee;
  lang: Locale;
  dict: Dictionary;
  className?: string;
}) {
  const c = dict.common;
  return (
    // The whole card is clickable through the title link; the ring shows on the card.
    <article
      className={cn(
        "group relative flex min-w-0 flex-col overflow-hidden rounded-card border border-line bg-card transition-shadow hover:shadow-lg hover:shadow-roast/10 has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-cherry",
        className,
      )}
    >
      <OriginVisual
        coffee={coffee}
        lang={lang}
        className="aspect-[4/3]"
        morph
        zoomOnHover
        sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
      />
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm text-ink-muted">
              {coffee.island} · {coffee.species}
            </p>
            <h3 className="mt-0.5 text-xl font-medium">
              <Link href={href(lang, `/origins/${coffee.slug}`)} className="after:absolute after:inset-0 focus-visible:outline-none">
                {coffee.name}
              </Link>
            </h3>
          </div>
          <p className="shrink-0 text-right">
            <span className="tabular block font-serif text-2xl leading-none">{coffee.scaScore}</span>
            <span className="text-xs text-ink-muted">{c.sca}</span>
          </p>
        </div>
        <p className="mt-3 leading-relaxed text-ink-soft">{coffee.summary[lang]}</p>
        <div className="mt-auto flex items-end justify-between gap-3 pt-5">
          <p className="min-w-0 text-xs leading-relaxed text-ink-muted">{coffee.notes.map((n) => n[lang]).join(" · ")}</p>
          <StatusPill
            status={coffee.available ? "Available" : "Reserved"}
            label={coffee.available ? c.available : c.reserved}
          />
        </div>
      </div>
    </article>
  );
}
