import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, ViewTransition } from "react";
import { href, type Locale } from "@/src/i18n/config";
import { resolveLocale } from "@/src/i18n/server";
import type { Dictionary } from "@/src/i18n/dictionaries";
import { coffees, type Species } from "@/src/content/coffees";
import { Container, SectionHeading, cn } from "@/src/components/ui";
import { CoffeeCard } from "@/src/components/site/CoffeeCard";

export async function generateMetadata({ params }: PageProps<"/[lang]/origins">): Promise<Metadata> {
  const { dict } = await resolveLocale(params);
  return { title: dict.origins.title };
}

const speciesList: Species[] = ["Arabica", "Robusta"];

async function OriginsContent({
  lang,
  dict,
  searchParams,
}: {
  lang: Locale;
  dict: Dictionary;
  searchParams: PageProps<"/[lang]/origins">["searchParams"];
}) {
  const o = dict.origins;
  const raw = (await searchParams).species;
  const species = speciesList.find((s) => s.toLowerCase() === raw);
  const list = species ? coffees.filter((c) => c.species === species) : coffees;

  const filters = [
    { label: o.filterAll, value: undefined },
    ...speciesList.map((s) => ({ label: s, value: s })),
  ];

  return (
    <>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <nav aria-label="Species" className="flex gap-2">
          {filters.map((f) => {
            const active = f.value === species;
            const target = f.value
              ? `${href(lang, "/origins")}?species=${f.value.toLowerCase()}`
              : href(lang, "/origins");
            return (
              <Link
                key={f.label}
                href={target}
                transitionTypes={["filter"]}
                scroll={false}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-11 items-center rounded-full border px-4 text-sm transition-colors",
                  active
                    ? "border-ink bg-ink text-paper"
                    : "border-line text-ink-soft hover:border-ink hover:text-ink",
                )}
              >
                {f.label}
              </Link>
            );
          })}
        </nav>
        <p className="tabular text-sm text-ink-muted">
          {list.length} {o.countLabel}
        </p>
      </div>
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((c) => (
          // Animates only for filter changes (Link transitionTypes), not other navigations.
          <ViewTransition
            key={c.slug}
            default="none"
            enter={{ filter: "card-enter", default: "none" }}
            exit={{ filter: "card-exit", default: "none" }}
            update={{ filter: "card-move", default: "none" }}
          >
            <CoffeeCard coffee={c} lang={lang} dict={dict} />
          </ViewTransition>
        ))}
      </div>
    </>
  );
}

export default async function OriginsPage({ params, searchParams }: PageProps<"/[lang]/origins">) {
  const { lang, dict } = await resolveLocale(params);
  const o = dict.origins;

  return (
    <>
      <section className="border-b border-line">
        <Container width="wide" className="py-14 lg:py-20">
          <SectionHeading as="h1" eyebrow={o.eyebrow} title={o.title} lede={o.lede} />
        </Container>
      </section>
      <section className="py-12 lg:py-16">
        <Container width="wide">
          <Suspense fallback={<div className="h-64 animate-pulse rounded bg-paper-deep/50" />}>
            <OriginsContent lang={lang} dict={dict} searchParams={searchParams} />
          </Suspense>
        </Container>
      </section>
    </>
  );
}
