import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { href, locales } from "@/src/i18n/config";
import { resolveLocale } from "@/src/i18n/server";
import { coffees, getCoffee } from "@/src/content/coffees";
import { ButtonLink, Container, Icon, StatusPill } from "@/src/components/ui";
import { OriginVisual } from "@/src/components/site/OriginArt";
import { CoffeeCard } from "@/src/components/site/CoffeeCard";

export function generateStaticParams() {
  return locales.flatMap((lang) => coffees.map((c) => ({ lang, slug: c.slug })));
}

export async function generateMetadata({
  params,
}: PageProps<"/[lang]/origins/[slug]">): Promise<Metadata> {
  const { lang } = await resolveLocale(params);
  const coffee = getCoffee((await params).slug);
  if (!coffee) return {};
  return { title: coffee.name, description: coffee.summary[lang] };
}

export default async function OriginPage({ params }: PageProps<"/[lang]/origins/[slug]">) {
  const { lang, dict } = await resolveLocale(params);
  const coffee = getCoffee((await params).slug);
  if (!coffee) notFound();

  const c = dict.common;
  const o = dict.origins;
  const specs = [
    { label: c.island, value: coffee.island },
    { label: c.altitude, value: coffee.altitude },
    { label: c.process, value: coffee.process[lang] },
    { label: c.variety, value: coffee.variety },
    { label: c.harvest, value: coffee.harvest[lang] },
    { label: c.grade, value: coffee.grade },
  ];
  const others = coffees.filter((x) => x.slug !== coffee.slug).slice(0, 3);

  return (
    <>
      <Container width="wide" className="pt-8">
        <Link
          href={href(lang, "/origins")}
          className="inline-flex min-h-11 items-center gap-1.5 text-sm text-ink-soft hover:text-ink"
        >
          <Icon name="arrowLeft" />
          {o.back}
        </Link>
      </Container>

      <article>
        <Container width="wide" className="grid gap-10 py-10 lg:grid-cols-2 lg:gap-16 lg:py-14">
          <figure className="min-w-0 lg:sticky lg:top-24 lg:self-start">
            <OriginVisual
              coffee={coffee}
              lang={lang}
              priority
              morph
              showCaption={!coffee.photo}
              artworkLabel={c.artwork}
              sizes="(min-width: 1024px) 50vw, 100vw"
              className="aspect-[4/5] rounded-card"
            />
            {coffee.photo && (
              <figcaption className="mt-2 text-xs text-ink-muted">
                {coffee.photo.alt[lang]} · {coffee.photo.author}, {coffee.photo.license}
              </figcaption>
            )}
          </figure>

          <div className="min-w-0">
            <p className="text-sm font-medium text-cherry">
              {coffee.region[lang]}
            </p>
            <h1 className="mt-3 text-5xl font-medium leading-[1.05] tracking-tight lg:text-6xl">
              {coffee.name}
            </h1>
            <p className="mt-5 text-xl leading-relaxed text-ink-soft">{coffee.summary[lang]}</p>

            <div className="mt-8 flex flex-wrap items-center gap-6 border-y border-line py-6">
              <div>
                <p className="tabular font-serif text-5xl leading-none">{coffee.scaScore}</p>
                <p className="mt-1 text-xs text-ink-muted">{c.sca}</p>
              </div>
              <div className="min-w-0 flex-1 basis-56">
                <p className="text-xs text-ink-muted">{c.tastingNotes}</p>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {coffee.notes.map((n) => (
                    <li key={n.en} className="rounded-full bg-paper-deep px-3 py-1 text-sm">
                      {n[lang]}
                    </li>
                  ))}
                </ul>
              </div>
              <StatusPill
                status={coffee.available ? "Available" : "Reserved"}
                label={coffee.available ? c.available : c.reserved}
              />
            </div>

            <section className="mt-10">
              <h2 className="text-2xl font-medium">{o.storyTitle}</h2>
              <p className="mt-4 text-lg leading-relaxed text-ink-soft">{coffee.story[lang]}</p>
            </section>

            <section className="mt-10">
              <h2 className="text-2xl font-medium">{o.specsTitle}</h2>
              <dl className="mt-4 divide-y divide-line rounded-card border border-line bg-card">
                {specs.map((s) => (
                  <div key={s.label} className="flex justify-between gap-6 px-5 py-3.5 text-sm">
                    <dt className="text-ink-muted">{s.label}</dt>
                    <dd className="text-right font-medium">{s.value}</dd>
                  </div>
                ))}
              </dl>
            </section>

            <ButtonLink
              href={`${href(lang, "/contact")}?coffee=${coffee.slug}`}
              size="lg"
              className="mt-10"
            >
              {o.requestThis}
              <Icon name="arrowRight" />
            </ButtonLink>
          </div>
        </Container>
      </article>

      <section className="border-t border-line bg-paper-deep/50 py-16">
        <Container width="wide">
          <h2 className="text-3xl font-medium">{o.otherOrigins}</h2>
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {others.map((x) => (
              <CoffeeCard key={x.slug} coffee={x} lang={lang} dict={dict} />
            ))}
          </div>
        </Container>
      </section>
    </>
  );
}
