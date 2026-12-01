import type { Metadata } from "next";
import { resolveLocale } from "@/src/i18n/server";
import { Container, Icon, SectionHeading, cn } from "@/src/components/ui";
import { SampleCta } from "@/src/components/site/SampleCta";

export async function generateMetadata({ params }: PageProps<"/[lang]/quality">): Promise<Metadata> {
  const { dict } = await resolveLocale(params);
  return { title: dict.quality.title };
}

export default async function QualityPage({ params }: PageProps<"/[lang]/quality">) {
  const { lang, dict } = await resolveLocale(params);
  const q = dict.quality;

  return (
    <>
      <section className="border-b border-line">
        <Container width="wide" className="py-14 lg:py-20">
          <SectionHeading as="h1" eyebrow={q.eyebrow} title={q.title} lede={q.lede} />
        </Container>
      </section>

      <section className="py-14 lg:py-20">
        <Container width="wide">
          <h2 className="text-3xl font-medium">{q.tableTitle}</h2>
          {/* Phones: one card per grade, so no column hides off-screen. */}
          <ul className="mt-6 grid gap-3 md:hidden">
            {q.rows.map((r) => (
              <li key={r.grade} className={cn("rounded-card border border-line bg-card p-4", r.highlight && "bg-leaf-soft/50")}>
                <p className="flex items-center gap-2 font-medium">
                  {r.highlight && <Icon name="check" className="text-leaf" />}
                  {r.grade}
                </p>
                <dl className="mt-3 grid grid-cols-3 gap-3 text-sm">
                  <div>
                    <dt className="text-xs text-ink-muted">{q.columns.defects}</dt>
                    <dd className="tabular mt-0.5">{r.defects}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-ink-muted">{q.columns.score}</dt>
                    <dd className="tabular mt-0.5">{r.score}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-ink-muted">{q.columns.market}</dt>
                    <dd className="mt-0.5">{r.market}</dd>
                  </div>
                </dl>
              </li>
            ))}
          </ul>
          <div className="mt-6 hidden overflow-hidden rounded-card border border-line bg-card md:block">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">{q.tableCaption}</caption>
              <thead className="border-b border-line bg-paper-deep/60 text-ink-soft">
                <tr>
                  {Object.values(q.columns).map((col) => (
                    <th key={col} scope="col" className="px-5 py-3.5 font-medium">
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {q.rows.map((r) => (
                  <tr key={r.grade} className={cn(r.highlight && "bg-leaf-soft/50")}>
                    <th scope="row" className="px-5 py-4 font-medium">
                      <span className="flex items-center gap-2">
                        {r.highlight && <Icon name="check" className="text-leaf" />}
                        {r.grade}
                      </span>
                    </th>
                    <td className="tabular px-5 py-4">{r.defects}</td>
                    <td className="tabular px-5 py-4">{r.score}</td>
                    <td className="px-5 py-4">{r.market}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-ink-muted">{q.tableCaption}</p>
        </Container>
      </section>

      <SampleCta lang={lang} dict={dict} />
    </>
  );
}
