import { Suspense } from "react";
import type { Metadata } from "next";
import { resolveLocale } from "@/src/i18n/server";
import { coffees } from "@/src/content/coffees";
import { Container, SectionHeading } from "@/src/components/ui";
import { SampleRequestForm } from "./SampleRequestForm";

export async function generateMetadata({ params }: PageProps<"/[lang]/contact">): Promise<Metadata> {
  const { dict } = await resolveLocale(params);
  return { title: dict.contact.title };
}

async function SampleRequestWithSearch({
  copy,
  searchParams,
}: {
  copy: Awaited<ReturnType<typeof resolveLocale>>["dict"]["contact"];
  searchParams: PageProps<"/[lang]/contact">["searchParams"];
}) {
  const requested = (await searchParams).coffee;
  const preselected = typeof requested === "string" ? requested : undefined;

  return (
    <SampleRequestForm
      copy={copy}
      email="export@nusantaracoffee.id"
      coffees={coffees.map(({ slug, name }) => ({ slug, name }))}
      preselected={preselected}
    />
  );
}

export default async function ContactPage({ params, searchParams }: PageProps<"/[lang]/contact">) {
  const { dict } = await resolveLocale(params);
  const c = dict.contact;

  return (
    <section className="py-14 lg:py-20">
      <Container width="wide" className="grid items-start gap-12 lg:grid-cols-[1fr_1.4fr]">
        <div className="lg:sticky lg:top-24">
          <SectionHeading as="h1" eyebrow={c.eyebrow} title={c.title} lede={c.lede} />
          <p className="mt-8 text-sm text-ink-soft">
            {c.direct}{" "}
            <a href="mailto:export@nusantaracoffee.id" className="font-medium text-ink underline underline-offset-4">
              export@nusantaracoffee.id
            </a>
          </p>
        </div>
        <div className="rounded-card border border-line bg-card p-6 sm:p-8">
          <Suspense fallback={<div className="h-64 animate-pulse rounded bg-paper-deep/50" />}>
            <SampleRequestWithSearch copy={c} searchParams={searchParams} />
          </Suspense>
        </div>
      </Container>
    </section>
  );
}
