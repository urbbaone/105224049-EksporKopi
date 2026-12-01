import Link from "next/link";
import { href, type Locale } from "@/src/i18n/config";
import type { Dictionary } from "@/src/i18n/dictionaries";
import { Container } from "@/src/components/ui";
import { SiteNav } from "./SiteNav";
import { Wordmark } from "./Wordmark";

export function SiteHeader({ lang, dict }: { lang: Locale; dict: Dictionary }) {
  const n = dict.nav;
  return (
    <header className="sticky top-0 z-40 border-b border-line/70 bg-paper/90 backdrop-blur">
      <Container width="wide" className="relative flex h-16 items-center justify-between">
        <Link href={href(lang)} aria-label="Nusantara Coffee Export, home" className="inline-flex min-h-11 items-center">
          <Wordmark />
        </Link>
        <SiteNav
          lang={lang}
          links={[
            { href: href(lang, "/origins"), label: n.origins },
            { href: href(lang, "/quality"), label: n.quality },
            { href: href(lang, "/about"), label: n.about },
            { href: href(lang, "/dashboard"), label: n.dashboard },
            { href: href(lang, "/documents"), label: n.documents },
            { href: href(lang, "/upload"), label: n.upload },
          ]}
          cta={{ href: href(lang, "/contact"), label: n.requestSamples }}
          labels={{ nav: n.label, menu: n.menu, close: n.close, language: n.language }}
        />
      </Container>
    </header>
  );
}
