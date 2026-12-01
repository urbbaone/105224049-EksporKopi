import Link from "next/link";
import { href, type Locale } from "@/src/i18n/config";
import type { Dictionary } from "@/src/i18n/dictionaries";
import { Container } from "@/src/components/ui";
import { Wordmark } from "./Wordmark";

export function SiteFooter({ lang, dict }: { lang: Locale; dict: Dictionary }) {
  const n = dict.nav;
  const f = dict.footer;
  const columns = [
    {
      title: f.explore,
      links: [
        { href: href(lang, "/origins"), label: n.origins },
        { href: href(lang, "/quality"), label: n.quality },
      ],
    },
    {
      title: f.company,
      links: [
        { href: href(lang, "/about"), label: n.about },
        { href: href(lang, "/contact"), label: n.contact },
      ],
    },
    {
      title: f.operations,
      links: [
        { href: href(lang, "/dashboard"), label: n.dashboard },
        { href: href(lang, "/documents"), label: n.documents },
        { href: href(lang, "/upload"), label: n.upload },
      ],
    },
  ];

  return (
    <footer className="on-dark mt-auto bg-roast-deep text-paper/75">
      <Container width="wide" className="grid gap-10 py-14 md:grid-cols-[2fr_1fr_1fr_1fr]">
        <div className="max-w-sm">
          <Wordmark inverse />
          <p className="mt-4 text-sm leading-relaxed">{f.tagline}</p>
          <p className="mt-2 text-sm leading-relaxed">{f.ports}</p>
        </div>
        {columns.map((col) => (
          <div key={col.title}>
            <h2 className="font-sans text-sm font-medium text-paper">
              {col.title}
            </h2>
            <ul className="mt-2 text-sm">
              {col.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="inline-flex min-h-11 items-center hover:text-paper">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </Container>
      <div className="border-t border-paper/10">
        <Container width="wide" className="py-5 text-xs text-paper/70">
          {f.rights}
        </Container>
      </div>
    </footer>
  );
}
