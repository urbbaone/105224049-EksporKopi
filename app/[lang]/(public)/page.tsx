import { href } from "@/src/i18n/config";
import { resolveLocale } from "@/src/i18n/server";
import { coffees, getCoffee } from "@/src/content/coffees";
import { ButtonLink, Container, Icon, SectionHeading } from "@/src/components/ui";
import { CoffeeCard } from "@/src/components/site/CoffeeCard";
import { OriginVisual } from "@/src/components/site/OriginArt";
import { SampleCta } from "@/src/components/site/SampleCta";

const islands = ["Sumatra", "Java", "Sulawesi", "Bali", "Flores"];

export default async function HomePage({ params }: PageProps<"/[lang]">) {
  const { lang, dict } = await resolveLocale(params);
  const h = dict.home;
  const featured = coffees.slice(0, 3);
  // Hero shows three origins that have photographs.
  const [big, topRight, bottomRight] = ["gayo-arabica", "bali-kintamani", "java-preanger"].map(
    (slug) => getCoffee(slug)!,
  );

  return (
    <>
      {/* Hero */}
      <section className="border-b border-line">
        <Container width="wide" className="grid items-center gap-10 py-12 lg:min-h-[min(46rem,calc(100svh-4rem))] lg:grid-cols-[1.1fr_1fr] lg:py-16">
          <div className="min-w-0">
            <ul aria-label={h.eyebrow} style={{ "--i": 0 } as React.CSSProperties} className="hero-rise mb-5 flex flex-wrap gap-x-3 gap-y-1 text-sm font-medium text-cherry">
              {islands.map((i) => (
                <li key={i}>{i}</li>
              ))}
            </ul>
            <h1 style={{ "--i": 1 } as React.CSSProperties} className="hero-rise text-[2.5rem] font-medium leading-[1.04] tracking-tight sm:text-6xl lg:text-7xl">
              {h.title}
            </h1>
            <p style={{ "--i": 2 } as React.CSSProperties} className="hero-rise mt-6 max-w-xl text-lg leading-relaxed text-ink-soft">{h.lede}</p>
            <div style={{ "--i": 3 } as React.CSSProperties} className="hero-rise mt-9 flex flex-wrap gap-3">
              <ButtonLink href={href(lang, "/origins")} size="lg">
                {h.primary}
              </ButtonLink>
              <ButtonLink href={href(lang, "/contact")} size="lg" variant="secondary">
                {h.secondary}
              </ButtonLink>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:gap-4">
            <OriginVisual
              coffee={big}
              lang={lang}
              priority
              showCaption
              sizes="(min-width: 1024px) 22vw, 50vw"
              className="row-span-2 min-h-72 rounded-card"
            />
            <OriginVisual
              coffee={topRight}
              lang={lang}
              priority
              showCaption
              sizes="(min-width: 1024px) 22vw, 50vw"
              className="aspect-[4/3] rounded-card lg:aspect-square"
            />
            <OriginVisual
              coffee={bottomRight}
              lang={lang}
              showCaption
              sizes="(min-width: 1024px) 22vw, 50vw"
              className="aspect-[4/3] rounded-card lg:aspect-square"
            />
          </div>
        </Container>
      </section>

      {/* Stats (sample figures, client to confirm) */}
      <section aria-label={h.originsEyebrow} className="border-b border-line bg-paper-deep/60">
        <Container width="wide">
          <dl className="grid grid-cols-2 md:grid-cols-4 md:divide-x md:divide-line">
            {h.stats.map((s) => (
              <div key={s.label} className="flex flex-col-reverse px-2 py-7 md:px-8">
                <dt className="mt-1 text-sm text-ink-soft">{s.label}</dt>
                <dd className="tabular font-serif text-4xl">{s.value}</dd>
              </div>
            ))}
          </dl>
        </Container>
      </section>

      {/* Origins */}
      <section className="py-20 lg:py-28">
        <Container width="wide">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <SectionHeading title={h.originsTitle} lede={h.originsLede} />
            <ButtonLink href={href(lang, "/origins")} variant="secondary" className="self-start md:self-auto">
              {dict.common.allOrigins}
              <Icon name="arrowRight" />
            </ButtonLink>
          </div>
          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((c, i) => (
              // Two cards on tablet so the row never leaves an orphan.
              <CoffeeCard key={c.slug} coffee={c} lang={lang} dict={dict} className={i === 2 ? "sm:max-lg:hidden" : undefined} />
            ))}
          </div>
        </Container>
      </section>

      {/* Process: one line from farm to port */}
      <section className="on-dark bg-roast-deep py-20 text-paper lg:py-28">
        <Container width="wide">
          <h2 className="max-w-2xl text-3xl font-medium text-paper sm:text-4xl">{h.processTitle}</h2>
          <p className="mt-3 max-w-xl text-paper/75">{h.processEyebrow}</p>
          <ol className="relative mt-14 grid gap-10 border-l border-paper/20 pl-7 lg:grid-cols-4 lg:gap-x-8 lg:gap-y-12 lg:border-l-0 lg:pl-0">
            {h.process.map((step) => (
              <li key={step.title} className="relative min-w-0 lg:border-t lg:border-paper/20 lg:pt-8">
                <span
                  aria-hidden="true"
                  className="absolute -left-[2.0625rem] top-1.5 h-3 w-3 rounded-full border-2 border-honey bg-roast-deep lg:-top-1.5 lg:left-0"
                />
                <h3 className="text-lg font-medium text-paper">{step.title}</h3>
                <p className="mt-2 leading-relaxed text-paper/75">{step.body}</p>
              </li>
            ))}
          </ol>
        </Container>
      </section>

      <SampleCta lang={lang} dict={dict} />
    </>
  );
}
