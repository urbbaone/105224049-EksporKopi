"use client";

import { useEffect, useState } from "react";
import { Button, StatusPill } from "@/src/components/ui";

interface CuacaResponse {
  suhuC: number;
  waktu: string;
}

const ORIGIN_LOCATIONS = [
  { id: "jakarta", label: "Pelabuhan Tanjung Priok (Jakarta)", lat: -6.10, lon: 106.88 },
  { id: "gayo", label: "Aceh Gayo (Takengon)", lat: 4.63, lon: 96.84 },
  { id: "toraja", label: "Tana Toraja", lat: -3.05, lon: 119.86 },
  { id: "kintamani", label: "Bali Kintamani", lat: -8.24, lon: 115.36 },
  { id: "ijen", label: "Java Ijen", lat: -8.06, lon: 114.24 },
] as const;

export function WeatherWidget() {
  const [selectedId, setSelectedId] = useState<string>(ORIGIN_LOCATIONS[0].id);
  const [data, setData] = useState<CuacaResponse | null>(null);
  const [status, setStatus] = useState<"loading" | "success" | "error">("loading");
  const [errorMessage, setErrorMessage] = useState<string>("");
  const [retryCount, setRetryCount] = useState(0);

  const currentOrigin =
    ORIGIN_LOCATIONS.find((loc) => loc.id === selectedId) ?? ORIGIN_LOCATIONS[0];

  useEffect(() => {
    let cancelled = false;

    fetch(`/api/v1/cuaca?lat=${currentOrigin.lat}&lon=${currentOrigin.lon}`, {
      cache: "no-store",
    })
      .then(async (res) => {
        if (cancelled) return;
        if (!res.ok) {
          const body = await res.json().catch(() => null);
          const detail =
            body && typeof body.detail === "string"
              ? body.detail
              : `Layanan cuaca tidak tersedia (HTTP ${res.status}).`;
          setErrorMessage(detail);
          setStatus("error");
          return;
        }
        const json = (await res.json()) as CuacaResponse;
        if (!cancelled) {
          setData(json);
          setStatus("success");
        }
      })
      .catch(() => {
        if (!cancelled) {
          setErrorMessage(
            "Koneksi ke layanan cuaca gagal. Periksa jaringan lalu coba lagi."
          );
          setStatus("error");
        }
      });

    return () => {
      cancelled = true;
    };
  }, [currentOrigin.lat, currentOrigin.lon, retryCount]);

  const handleOriginChange = (nextId: string) => {
    setSelectedId(nextId);
    setStatus("loading");
    setErrorMessage("");
  };

  const handleRetry = () => {
    setStatus("loading");
    setErrorMessage("");
    setRetryCount((c) => c + 1);
  };

  return (
    <section
      aria-labelledby="weather-widget-heading"
      className="rounded-card border border-line bg-card p-6"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-widest text-ink-muted">
            External Service · Open-Meteo
          </p>
          <h2
            id="weather-widget-heading"
            className="mt-1 font-serif text-xl font-medium tracking-tight text-ink"
          >
            Kondisi Cuaca Pelabuhan &amp; Daerah Asal
          </h2>
        </div>

        <div className="flex items-center gap-3">
          <label htmlFor="origin-weather-select" className="sr-only">
            Pilih lokasi asal kopi
          </label>
          <select
            id="origin-weather-select"
            value={selectedId}
            onChange={(e) => handleOriginChange(e.target.value)}
            className="rounded-lg border border-line bg-paper px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-cherry"
          >
            {ORIGIN_LOCATIONS.map((loc) => (
              <option key={loc.id} value={loc.id}>
                {loc.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="mt-5 rounded-lg border border-line/70 bg-paper/70 p-4">
        {status === "loading" && (
          <div className="flex items-center justify-between" aria-live="polite">
            <div className="space-y-2">
              <div className="h-4 w-44 animate-pulse rounded bg-line/60" />
              <div className="h-3 w-32 animate-pulse rounded bg-line/40" />
            </div>
            <span className="text-xs font-medium text-ink-muted">Memuat data cuaca…</span>
          </div>
        )}

        {status === "error" && (
          <div
            role="alert"
            className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
          >
            <div>
              <p className="text-sm font-medium text-cherry-deep">
                Layanan cuaca sedang tidak tersedia
              </p>
              <p className="mt-0.5 text-xs text-ink-muted">{errorMessage}</p>
            </div>
            <Button
              type="button"
              variant="secondary"
              onClick={handleRetry}
            >
              Coba Lagi
            </Button>
          </div>
        )}

        {status === "success" && data && (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs text-ink-muted">{currentOrigin.label}</p>
              <p className="mt-1 font-serif text-2xl font-medium text-ink tabular">
                {data.suhuC.toFixed(1)} °C
              </p>
              <p className="mt-0.5 text-xs text-ink-muted tabular">
                Pembaruan terakhir: {data.waktu}
              </p>
            </div>
            <StatusPill status="Verified" />
          </div>
        )}
      </div>
    </section>
  );
}
