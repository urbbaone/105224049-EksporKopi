import { href, type Locale } from "@/src/i18n/config";
import type { Dictionary } from "@/src/i18n/dictionaries";
import { ButtonLink, Container, Icon } from "@/src/components/ui";

export function SampleCta({ lang, dict }: { lang: Locale; dict: Dictionary }) {
  const h = dict.home;
  return (
    <section className="border-t border-line bg-paper-deep">
      <Container className="flex flex-col items-start gap-6 py-16 md:flex-row md:items-center md:justify-between">
        <div className="max-w-xl">
          <h2 className="text-3xl font-medium sm:text-4xl">{h.ctaTitle}</h2>
          <p className="mt-3 text-ink-soft">{h.ctaBody}</p>
        </div>
        <ButtonLink href={href(lang, "/contact")} size="lg">
          {h.ctaButton}
          <Icon name="arrowRight" />
        </ButtonLink>
      </Container>
    </section>
  );
}
