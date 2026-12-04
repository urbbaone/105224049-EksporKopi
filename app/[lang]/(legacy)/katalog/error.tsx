"use client";

import { useEffect } from "react";

export default function GalatKatalog({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    console.error("galat katalog", error.digest);
  }, [error]);

  return (
    <main
      role="alert"
      className="space-y-3 rounded-xl border border-red-200 bg-red-50 p-6 text-red-950 shadow-sm"
    >
      <h1 className="text-lg font-bold">Katalog gagal dimuat</h1>
      <p className="text-sm text-red-800">
        Periksa koneksi Anda, lalu coba lagi.
      </p>
      <button
        type="button"
        onClick={() => retry()}
        className="mt-2 rounded-lg border border-red-300 bg-white px-4 py-1.5 text-xs font-semibold text-red-900 shadow-sm hover:bg-red-100 transition"
      >
        Coba lagi
      </button>
    </main>
  );
}
