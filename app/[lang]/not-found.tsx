import Link from "next/link";
import { buttonClass } from "@/src/components/ui";

// not-found.tsx receives no params, so it shows both languages.
// Linking to "/" lets the proxy send visitors to their preferred locale.
export default function NotFound() {
  return (
    <main id="main" className="flex flex-1 items-center justify-center px-5 py-24">
      <div className="max-w-md text-center">
        <p className="tabular font-serif text-7xl text-ink-muted">404</p>
        <h1 className="mt-4 text-3xl font-medium">We couldn&apos;t find that page</h1>
        <p lang="id" className="mt-1 text-lg text-ink-soft">
          Halaman tidak ditemukan
        </p>
        <Link href="/" className={buttonClass({ className: "mt-8" })}>
          Home · Beranda
        </Link>
      </div>
    </main>
  );
}
