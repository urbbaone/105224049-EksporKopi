import "server-only";
import { notFound } from "next/navigation";
import { hasLocale, type Locale } from "./config";
import { getDictionary, type Dictionary } from "./dictionaries";

/** Reads `lang` from route params, 404s on unknown locales, and loads its dictionary. */
export async function resolveLocale(
  params: Promise<{ lang: string }>,
): Promise<{ lang: Locale; dict: Dictionary }> {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  return { lang, dict: await getDictionary(lang) };
}
