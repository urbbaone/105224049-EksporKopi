# Dokumen Teknis Modul 9 — Konsumsi Layanan dan Pengujian API

Nama/NIM : Bagas Efriliyanto Setiawan / 105224049  
Repositori : https://github.com/urbbaone/105224049-EksporKopi.git (branch `praktikum/modul-09`)

---

## 1. Layanan Eksternal

- **Nama layanan**: Open-Meteo Weather Forecast API
- **URL dokumentasi**: https://open-meteo.com/en/docs
- **Data yang diambil**: Suhu udara terkini (`current.temperature_2m`, dalam °C) dan stempel waktu pengamatan (`current.time`, zona waktu `Asia/Jakarta`) untuk koordinat acuan `lat = -6.23`, `lon = 106.78`.
- **Ketentuan pemakaian**: API publik tanpa API key untuk keperluan pengembangan/non-komersial; endpoint internal `/api/v1/cuaca` mengirim header `Cache-Control: no-store` agar data cuaca tidak di-cache.
- **Nama environment variable** (tanpa nilai rahasia):
  - `DATABASE_URL`
  - `CUACA_API_URL`
  - `CUACA_API_KEY` (opsional, disiapkan bila beralih ke layanan berkunci)
- **Isi `.env.example`**:
  ```env
  DATABASE_URL=
  CUACA_API_URL=
  CUACA_API_KEY=
  ```
- **Timeout, Validasi, dan Fallback** (`lib/eksternal/cuaca.ts` & `app/api/v1/cuaca/route.ts`):
  - **Timeout**: `fetch(url.toString(), { signal: AbortSignal.timeout(3000) })` membatasi waktu tunggu maksimal 3 detik.
  - **Validasi**: Respons JSON divalidasi dengan skema Zod `{ current: { time: z.string(), temperature_2m: z.number() } }` via `safeParse`.
  - **Fallback**: `ambilCuaca()` tidak pernah melempar galat; jika status bukan `2xx`, format JSON berubah, atau jaringan gagal/timeout, fungsi mencatat log terstruktur (`cuaca: status`, `cuaca: format respons berubah`, `cuaca: gagal <namaGalat>`) dan mengembalikan `null`. Pada `GET /api/v1/cuaca`, nilai `null` dikembalikan sebagai HTTP `503 Service Unavailable` berformat RFC 9457 (`application/problem+json`). Pada UI (`components/KartuCuaca.tsx`), nilai `null` dirender sebagai pesan status amber agar halaman katalog tetap dapat digunakan.
- **Keluaran `curl` `200` dan `503`**:
  - Respons `200 OK` (`CUACA_API_URL=https://api.open-meteo.com/v1/forecast`):
    ```http
    HTTP/1.1 200 OK
    vary: rsc, next-router-state-tree, next-router-prefetch, next-router-segment-prefetch
    cache-control: no-store
    content-type: application/json
    Date: Fri, 04 Dec 2026 08:38:42 GMT
    Connection: keep-alive
    Keep-Alive: timeout=5
    Transfer-Encoding: chunked

    {"suhuC":32.2,"waktu":"2026-10-16T15:30"}
    ```
    *(Nilai `waktu` aktual pada saat pengujian: `"2026-12-04T15:30"`, `suhuC`: `32.2`.)*
  - Respons `503 Service Unavailable` (`CUACA_API_URL=https://api.open-meteo.invalid/v1/forecast`):
    ```http
    HTTP/1.1 503 Service Unavailable
    vary: rsc, next-router-state-tree, next-router-prefetch, next-router-segment-prefetch
    content-type: application/problem+json
    Date: Fri, 04 Dec 2026 08:40:40 GMT
    Connection: keep-alive
    Keep-Alive: timeout=5
    Transfer-Encoding: chunked

    {"type":"https://api.nusantara-coffee.local/problems/service-unavailable","title":"Service Unavailable","status":503,"detail":"Layanan cuaca belum dapat dihubungi. Coba lagi beberapa saat.","instance":"/api/v1/cuaca"}
    ```

---

## 2. Strategi Cache

- **Konfigurasi `next.config.ts`**:
  ```ts
  import type { NextConfig } from "next";
  import path from "path";

  const nextConfig: NextConfig = {
    cacheComponents: true,
    partialPrefetching: true,
    outputFileTracingRoot: path.join(__dirname, "./"),
    turbopack: {
      root: path.join(__dirname, "./"),
    },
  };

  export default nextConfig;
  ```
- **Tabel Strategi Data Bersama vs Dinamis**:

  | Data / Sumber | Sifat Data | Direktif & `cacheLife` | `cacheTag` | Pembatalan Cache |
  | :--- | :--- | :--- | :--- | :--- |
  | Daftar `Document` (`daftarDocumentPublik()` di `lib/layanan/document.ts`) | Data bersama (publik) | `"use cache"`, `cacheLife("hours")` | `"document"` | `revalidateTag("document", "max")` setelah `POST`, `PATCH`, `DELETE` sukses pada `/api/v1/documents` & `/api/v1/documents/[id]` |
  | Suhu kampus (`KartuCuaca` / `ambilCuaca()`) | Data eksternal real-time (tidak di-cache) | Tanpa `"use cache"`, dibungkus `<Suspense>` | — | Tidak di-cache; `/api/v1/cuaca` mengirim `Cache-Control: no-store` |
  | Detail item katalog (`app/[lang]/(legacy)/katalog/[id]/page.tsx`) | Rute dinamis membaca `params` | Dibungkus `<Suspense>` (`DetailItemKonten`) | — | Tidak memblokir navigasi (`instant-shell-url-data` terselesaikan) |

- **Hasil Pengamatan Empat Waktu `"Data diambil pukul"`**:
  - Muat ulang ke-1 (awal): `[ISI: HH.MM.SS WIB]`
  - Muat ulang ke-2 (sebelum `PATCH`): `[ISI: HH.MM.SS WIB — sama dengan ke-1]`
  - Muat ulang ke-3 (sebelum `PATCH`): `[ISI: HH.MM.SS WIB — sama dengan ke-1]`
  - Muat ulang ke-1 setelah `PATCH` (stale-while-revalidate): `[ISI: HH.MM.SS WIB — masih data lama]`
  - Muat ulang ke-2 setelah `PATCH` (data segar): `[ISI: HH.MM.SS WIB — berubah menjadi data baru]`

---

## 3. Kondisi Antarmuka

- **Kondisi Memuat (`app/[lang]/(legacy)/katalog/loading.tsx`)**:
  - Menampilkan `<main aria-busy="true">` dengan `<p className="sr-only">Memuat katalog…</p>`, kerangka judul, dan grid kartu `animate-pulse`.
  - Tangkapan layar: `[ISI: Sisipkan tangkapan layar kondisi memuat / skeleton]`
- **Kondisi Sebagian (`components/KartuCuaca.tsx` saat `CUACA_API_URL` gagal)**:
  - Katalog tetap tampil dengan kotak peringatan amber `<p role="status">Data suhu kampus belum tersedia. Katalog tetap dapat digunakan.</p>`.
  - Tangkapan layar: `[ISI: Sisipkan tangkapan layar kondisi sebagian]`
- **Kondisi Galat (`app/[lang]/(legacy)/katalog/error.tsx`)**:
  - Menampilkan `<main role="alert">` berjudul `"Katalog gagal dimuat"`, pesan `"Periksa koneksi Anda, lalu coba lagi."`, dan tombol `"Coba lagi"` yang memanggil `retry()`.
  - Tangkapan layar: `[ISI: Sisipkan tangkapan layar kondisi galat (overlay dev ditutup)]`

---

## 4. Pengujian API

- **Tabel Rencana & Hasil Uji (Sumber Harapan: `docs/api/openapi.yaml`)**:

  | Endpoint | Skenario | Status Harapan (`openapi.yaml`) | Hasil Aktual |
  | :--- | :--- | :---: | :---: |
  | `GET /api/v1/documents` | Ambil daftar dokumen valid + metadata paginasi | `200` | Lulus (`200`) |
  | `GET /api/v1/documents` | Query tidak valid (`limit=0`, `limit=999`, `page=0`, `status=Invalid`, `sortBy=unknown`) | `400` (`application/problem+json`) | Lulus (5 kasus `400`) |
  | `POST /api/v1/documents` | Payload valid (201 + header `Location: /api/v1/documents/{id}` + `revalidateTag`) | `201` | Lulus (`201`) |
  | `POST /api/v1/documents` | JSON rusak atau body kosong | `400` (`application/problem+json`) | Lulus (2 kasus `400`) |
  | `POST /api/v1/documents` | Field wajib kosong/kurang atau enum (`type`/`grade`) tidak valid | `422` (`application/problem+json`) | Lulus (4 kasus `422`) |
  | `GET /api/v1/documents/[id]` | ID ditemukan | `200` | Lulus (`200`) |
  | `GET /api/v1/documents/[id]` | ID tidak ditemukan | `404` (`application/problem+json`) | Lulus (`404`) |
  | `GET /api/v1/documents/[id]` | Format ID tidak valid | `400` (`application/problem+json`) | Lulus (`400`) |
  | `PATCH /api/v1/documents/[id]` | Pembaruan parsial valid + `revalidateTag` | `200` | Lulus (`200`) |
  | `PATCH /api/v1/documents/[id]` | Body kosong `{}` | `422` (`application/problem+json`) | Lulus (`422`) |
  | `PATCH /api/v1/documents/[id]` | ID tidak ditemukan | `404` (`application/problem+json`) | Lulus (`404`) |
  | `DELETE /api/v1/documents/[id]` | ID ditemukan + `revalidateTag` + `GET` ulang | `204` → `404` | Lulus (`204` → `404`) |
  | `DELETE /api/v1/documents/[id]` | ID tidak ditemukan | `404` (`application/problem+json`) | Lulus (`404`) |
  | `ambilCuaca()` (`tests/eksternal/cuaca.test.ts`) | Respons valid (`current=temperature_2m`), `503`, format berubah, `TimeoutError` | `{ suhuC, waktu }` / `null` | Lulus (4 uji) |
  | `GET /api/v1/cuaca` | Sukses (`200`, `Cache-Control: no-store`) & gagal (`503`, `application/problem+json`) | `200` & `503` | Lulus (2 uji) |

- **Keluaran `npm run test:run`**:
  ```text
  > my-app@0.1.0 test:run
  > vitest run

   RUN  v5.1.2 C:/Users/lenovo/Documents/BAGAS/PEMWEB/my-app-export

   ✓ tests/api/document-id.test.ts (8 tests) 382ms
   ✓ tests/api/document.test.ts (13 tests) 262ms
   ✓ tests/eksternal/cuaca.test.ts (4 tests) 50ms
   ✓ tests/api/cuaca.test.ts (2 tests) 17ms

   Test Files  4 passed (4)
        Tests  27 passed (27)
     Start at  16:26:14
     Duration  3.32s
  ```
- **Keluaran `npx @redocly/cli lint docs/api/openapi.yaml`**:
  ```text
  validating docs\api\openapi.yaml...
  docs\api\openapi.yaml: validated in 57ms

  Woohoo! Your API description is valid. 🎉
  You have 1 warning.
  ```
  *(Warning: `operation-4xx-response` pada `GET /cuaca` yang hanya mendefinisikan `200` dan `503`.)*
- **Tautan Koleksi Postman**: `[ISI: Tautan koleksi Postman]`
- **Bukti Uji Mutasi (Sebelum & Sesudah)**:
  - **Saat mutasi (`422` diubah sementara menjadi `400` di `validationProblem`)**:
    ```text
     FAIL  tests/api/document.test.ts > API /api/v1/documents > POST galat (field wajib kosong (title kosong)) mengembalikan 422 application/problem+json tanpa revalidateTag
    AssertionError: expected 400 to be 422 // Object.is equality

    - Expected
    + Received

    - 422
    + 400
    ```
  - **Sesudah mutasi dikembalikan ke `422` (`git diff src/lib/api/problem.ts` kosong)**:
    `Test Files 4 passed (4) | Tests 27 passed (27)`.

---

## 5. Keputusan Teknis

- **Alasan profil `cacheLife("hours")`**: Daftar dokumen publik pada katalog tidak berubah setiap detik, sehingga caching berjangka jam mengurangi kueri berulang ke PostgreSQL sambil tetap dapat dibatalkan kapan saja saat ada mutasi.
- **Alasan `revalidateTag("document", "max")` dan bukan `{ expire: 0 }` atau `updateTag`**: `revalidateTag(..., "max")` memakai semantik *stale-while-revalidate* yang menjaga respons tetap cepat (menyajikan data *stale* pada permintaan pertama sambil memperbarui cache di latar belakang), sedangkan `{ expire: 0 }` memblokir permintaan hingga regenerasi selesai, dan `updateTag` hanya diperuntukkan bagi Server Action (bukan Route Handler).
- **Teknik tiruan (`vi.mock` vs `vi.stubGlobal`)**: `vi.mock` dipakai untuk mengganti modul (`server-only`, `next/cache`, `@/lib/eksternal/cuaca`) sebelum impor handler agar uji tidak bergantung pada runtime bundler Next.js atau layanan eksternal; `vi.stubGlobal("fetch", ...)` dipakai untuk mengganti `fetch` global secara terkontrol di `tests/eksternal/cuaca.test.ts` (dan otomatis dipulihkan oleh `unstubGlobals: true`) sehingga uji berjalan cepat, deterministik, dan mampu mensimulasikan `503`, perubahan skema, maupun `TimeoutError` tanpa memanggil API Open-Meteo asli.

---

## 6. Kendala dan Penyelesaian

- **Paket Prisma 7 belum tercatat di `package.json`**: Saat menjalankan `npm install` untuk Vitest, paket `prisma`, `@prisma/client`, `@prisma/adapter-pg`, `pg`, dan `dotenv` sempat terhapus dari `node_modules`. Diselesaikan dengan memasang dan menyematkan versi Prisma 7 (`^7.10.1`) ke `package.json`.
- **Konflik biner `dotenv` vs `dotenv-cli`**: Paket `dotenv` menyediakan biner `dotenv` yang menimpa CLI `dotenv-cli`. Diselesaikan dengan memakai `dotenv-cli -e .env.test -- prisma migrate deploy` pada skrip `db:test` di `package.json`.
- **Peringatan `blocking-route` pada detail katalog**: `app/[lang]/(legacy)/katalog/[id]/page.tsx` sempat memicu `instant-shell-url-data` karena `await params` berada di luar `<Suspense>`. Diselesaikan dengan memindahkan pembacaan `params` ke komponen `DetailItemKonten` yang dibungkus `<Suspense>`.
- **Impor `server-only` pada Vitest**: `src/lib/db.ts` dan `lib/eksternal/cuaca.ts` mengimpor `server-only` yang melempar galat di lingkungan Node Vitest. Diselesaikan dengan `vi.mock("server-only", () => ({}))` sebelum impor modul pada berkas uji.
- **Kendala pribadi saat pengamatan manual**: `[ISI: Catat kendala pribadi bila ada, atau tulis "Tidak ada kendala tambahan."]`

---

## 7. Catatan Pemanfaatan AI

- **Alat yang digunakan**: Antigravity (Google DeepMind) — model Gemini 4 Hydrogen (Medium).
- **Ringkasan prompt per bagian**:
  - *Eksplorasi awal*: Memeriksa struktur proyek (`package.json`, `next.config.ts`, `prisma/schema.prisma`, `app/api/v1`, `docs/api/openapi.yaml`), menentukan entitas (`Document`), dan membuat branch `praktikum/modul-09`.
  - *Persiapan*: Memeriksa `tsc --noEmit`, memasang `server-only`, `vitest`, `vite`, `vite-tsconfig-paths`, `dotenv-cli`, menyiapkan basis data uji `produk_test`, `.env.test`, dan skrip `db:test`.
  - *Bagian 1*: Menyiapkan `.env.local` dan `.env.example`, membuat `lib/eksternal/cuaca.ts` (`ambilCuaca`) dan `app/api/v1/cuaca/route.ts`, memperbarui `docs/api/openapi.yaml`, serta memverifikasi respons `200` dan `503`.
  - *Bagian 2*: Mengaktifkan `cacheComponents: true` & `partialPrefetching: true`, memperbaiki `<Suspense>` di detail katalog, membuat `lib/layanan/document.ts`, memperbarui halaman katalog, dan menambahkan `revalidateTag("document", "max")` pada `POST`, `PATCH`, `DELETE`.
  - *Bagian 3*: Membuat `components/KartuCuaca.tsx` dalam `<Suspense>` tersendiri serta memperbarui `loading.tsx` dan `error.tsx` pada segmen katalog.
  - *Bagian 4*: Membuat `vitest.config.mts`, menyusun tabel rencana uji dari `docs/api/openapi.yaml`, serta menulis dan menjalankan `tests/api/document.test.ts` dan `tests/api/document-id.test.ts` terhadap `produk_test`.
  - *Bagian 5*: Menulis `tests/eksternal/cuaca.test.ts` dan `tests/api/cuaca.test.ts`, melakukan uji mutasi `422` → `400`, serta verifikasi akhir (`test:run`, `tsc`, `eslint`, Redocly lint).
  - *Dokumen Teknis*: Menyusun kerangka laporan teknis `docs/praktikum 9/modul-09.md` berdasarkan bukti nyata repositori.
- **Cara verifikasi**: Memastikan seluruh kode dan dokumentasi melalui `npm run test:run` (27/27 lulus pada `produk_test` dengan jumlah baris `coffee_export_db` tetap 6 sebelum dan sesudah uji), `npx tsc --noEmit`, `npm run lint`, `npx @redocly/cli lint docs/api/openapi.yaml`, pengujian `curl.exe` langsung untuk `200` dan `503`, serta uji mutasi `422` → `400`.
