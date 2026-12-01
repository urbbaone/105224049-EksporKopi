"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { localeNames, locales, switchLocale, type Locale } from "@/src/i18n/config";
import { buttonClass, cn } from "@/src/components/ui";

export interface NavLink {
  href: string;
  label: string;
}

interface Props {
  lang: Locale;
  links: NavLink[];
  cta: NavLink;
  labels: { nav: string; menu: string; close: string; language: string };
}

export function SiteNav({ lang, links, cta, labels }: Props) {
  const pathname = usePathname();
  // The menu is open only for the path it was opened on, so navigating closes it.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  const setOpen = (next: (v: boolean) => boolean) => setOpenOn(next(open) ? pathname : null);

  const isActive = (target: string) =>
    target === `/${lang}` ? pathname === target : pathname.startsWith(target);

  const linkList = (mobile: boolean) =>
    links.map((l) => (
      <li key={l.href}>
        <Link
          href={l.href}
          aria-current={isActive(l.href) ? "page" : undefined}
          className={cn(
            "transition-colors hover:text-ink aria-[current=page]:text-ink",
            mobile ? "block py-3 text-lg font-serif" : "inline-flex min-h-11 items-center text-sm",
            "text-ink-soft aria-[current=page]:font-medium",
          )}
        >
          {l.label}
        </Link>
      </li>
    ));

  const switcher = (
    <div role="group" aria-label={labels.language} className="flex items-center text-xs">
      {locales.map((l) => (
        <Link
          key={l}
          href={switchLocale(pathname, l)}
          hrefLang={l}
          lang={l}
          aria-current={l === lang ? "true" : undefined}
          title={localeNames[l]}
          className="group/lang inline-flex h-11 min-w-11 items-center justify-center rounded-full"
        >
          <span
            className={cn(
              "rounded-full px-2 py-1 font-medium uppercase",
              l === lang ? "bg-ink text-paper" : "text-ink-soft group-hover/lang:text-ink",
            )}
          >
            {l}
          </span>
        </Link>
      ))}
    </div>
  );

  return (
    <nav aria-label={labels.nav} className="flex items-center gap-6">
      <ul className="hidden items-center gap-7 md:flex">{linkList(false)}</ul>
      <div className="hidden md:block">{switcher}</div>
      <div className="hidden md:block">
        <Link href={cta.href} className={buttonClass()}>
          {cta.label}
        </Link>
      </div>

      <button
        type="button"
        className="inline-flex h-11 items-center rounded-full border border-line-strong px-4 text-sm md:hidden"
        aria-expanded={open}
        aria-controls="mobile-menu"
        onClick={() => setOpen((v) => !v)}
      >
        {open ? labels.close : labels.menu}
      </button>

      {/* Always mounted so it can animate closed; `invisible` keeps it out of the tab order. */}
      <div
          id="mobile-menu"
          data-open={open || undefined}
          className="invisible absolute inset-x-0 top-full -translate-y-2 border-b border-line bg-paper px-5 pb-6 opacity-0 shadow-lg transition-[opacity,translate,visibility] duration-200 ease-drawer data-open:visible data-open:translate-y-0 data-open:opacity-100 motion-reduce:translate-y-0 md:hidden"
        >
          <ul className="divide-y divide-line">{linkList(true)}</ul>
          <div className="mt-5 flex items-center justify-between">
            {switcher}
            <Link href={cta.href} className={buttonClass()}>
              {cta.label}
            </Link>
          </div>
        </div>
    </nav>
  );
}
