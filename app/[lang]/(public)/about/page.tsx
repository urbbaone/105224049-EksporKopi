import type { Metadata } from "next";
import { resolveLocale } from "@/src/i18n/server";
import { getCoffee, photoCredits } from "@/src/content/coffees";
import { Container, SectionHeading } from "@/src/components/ui";
import { OriginVisual } from "@/src/components/site/OriginArt";
import { SampleCta } from "@/src/components/site/SampleCta";

export async function generateMetadata({ params }: PageProps<"/[lang]/about">): Promise<Metadata> {
  const { dict } = await resolveLocale(params);
  return { title: dict.about.title };
}

export default async function AboutPage({ params }: PageProps<"/[lang]/about">) {
  const { lang, dict } = await resolveLocale(params);
  const a = dict.about;

  return (
    <>
      <section className="border-b border-line">
        <Container width="wide" className="grid items-center gap-10 py-14 lg:grid-cols-2 lg:py-20">
          <SectionHeading as="h1" eyebrow={a.eyebrow} title={a.title} lede={a.lede} titleClassName="text-[2rem] sm:text-5xl" />
          <OriginVisual
            coffee={getCoffee("flores-bajawa")!}
            lang={lang}
            priority
            showCaption
            sizes="(min-width: 1024px) 50vw, 100vw"
            className="aspect-[3/2] rounded-card"
          />
        </Container>
      </section>
      <section className="py-14 lg:py-20">
        <Container width="wide">
          <div className="grid gap-10 md:grid-cols-3">
            {a.sections.map((s) => (
              <div key={s.title} className="border-t-2 border-ink pt-5">
                <h2 className="text-2xl font-medium">{s.title}</h2>
                <p className="mt-3 leading-relaxed text-ink-soft">{s.body}</p>
              </div>
            ))}
          </div>
        </Container>
      </section>
      <section className="border-t border-line py-14">
        <Container width="wide">
          <h2 className="text-2xl font-medium">{dict.common.photoCredits}</h2>
          <p className="mt-2 text-sm text-ink-soft">{dict.common.photoCreditsLede}</p>
          <ul className="mt-6 grid gap-x-10 gap-y-3 text-sm sm:grid-cols-2">
            {photoCredits.map((p) => (
              <li key={p.src} className="min-w-0">
                <span className="font-medium">{p.coffee}:</span> {p.alt[lang]}.{" "}
                <a href={p.source} className="text-ink-soft underline underline-offset-4 hover:text-ink">
                  {p.author}, {p.license}
                </a>
              </li>
            ))}
          </ul>
        </Container>
      </section>
      <SampleCta lang={lang} dict={dict} />
    </>
  );
}
