// Shell for staff/operations pages (dashboard, documents, upload, unggah, katalog, tentang).
import { resolveLocale } from "@/src/i18n/server";
import { SiteHeader } from "@/src/components/site/SiteHeader";
import { SiteFooter } from "@/src/components/site/SiteFooter";

export default async function LegacyLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang, dict } = await resolveLocale(params);
  return (
    <div className="flex min-h-full flex-1 flex-col bg-paper text-ink">
      <SiteHeader lang={lang} dict={dict} />
      <main id="main" className="flex-1">{children}</main>
      <SiteFooter lang={lang} dict={dict} />
    </div>
  );
}
