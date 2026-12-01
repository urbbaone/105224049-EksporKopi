import { resolveLocale } from "@/src/i18n/server";
import { SiteHeader } from "@/src/components/site/SiteHeader";
import { SiteFooter } from "@/src/components/site/SiteFooter";

export default async function PublicLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang, dict } = await resolveLocale(params);
  return (
    <>
      <SiteHeader lang={lang} dict={dict} />
      <main id="main" className="flex-1">
        {children}
      </main>
      <SiteFooter lang={lang} dict={dict} />
    </>
  );
}
