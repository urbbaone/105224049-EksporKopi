# Dokumen Teknis Modul 12 — Pengujian Otomatis

Nama/NIM   : Bagas Efriliyanto Setiawan / 105224049
Repositori : https://github.com/urbbaone/105224049-EksporKopi

---

## 1. Strategi Pengujian

Pengujian otomatis disusun berlapis (piramida pengujian) menggunakan **Vitest 5.1.2** (project `unit` dan `integrasi`) serta **Playwright** (E2E pada Chromium) untuk memverifikasi fitur inti produk **Nusantara Coffee Export** (entitas `Document` yang dipetakan sebagai `Item` pada modul dasbor dan DAL).

| Fitur Inti | Unit Test (`vitest --project unit`) | Integration Test (`vitest --project integrasi`) | End-to-End Test (`playwright test`) | Skenario Negatif Utama |
|---|---|---|---|---|
| **Validasi & Pembuatan Item (`skemaBuatItem`, `buatItem`)** | `lib/schema.test.ts` (11 kasus `it.each` + normalisasi trim) dan `app/dasbor/actions.test.ts` (mock sesi, DAL, `revalidatePath`) | `tests/integrasi/dal-item.test.ts` (`buatItemUji` & `daftarItemMilik` ke PostgreSQL `produk_uji`) | `e2e/item.spec.ts` (pengguna1 mengisi formulir `/dasbor` memakai label/role hingga item muncul di daftar) | Judul 2 karakter, judul hanya spasi, jenis/grade di luar enum, field tambahan `pemilikId` (ditolak `z.strictObject`), kirim `pemilikId` palsu pada `FormData`, kirim tanpa sesi |
| **Otorisasi & Isolasi Kepemilikan Data (`boleh`, `cakupanItem`, DAL Item)** | `lib/otorisasi.test.ts` (8 baris matriks RBAC termasuk semua baris `false` + 2 kasus `cakupanItem`) | `tests/integrasi/dal-item.test.ts` (`daftarItemMilik`, `ambilItemMilik`, `hapusItemMilik` lintas `pengguna1`, `pengguna2`, `admin`) | `e2e/akses.spec.ts` (`GET /api/v1/items/9002` oleh `pengguna1` → `404` tanpa membocorkan judul item `pengguna2`) | Akses item milik pengguna lain (IDOR baca & hapus), eskalasi izin `item:kelola-semua` / `pengguna:lihat` oleh peran `PENGGUNA` |
| **Autentikasi & Endpoint Admin (`/masuk`, `ambilSesi`, `GET /api/v1/pengguna`)** | `lib/dal.test.ts` (`ambilSesi`, `sesiWajib`) dan `app/(auth)/actions.test.ts` (`daftar`, `masuk`, `keluar`) | `tests/fixture.ts` (pendaftaran akun sintetis `@uji.local` lewat `auth.api.signUpEmail` dan pembaruan peran `ADMIN`) | `e2e/auth.setup.ts` + `e2e/akses.spec.ts` (`GET /dasbor` tanpa login → `/masuk`, `POST /api/v1/documents` tanpa login → `401`, `GET /api/v1/pengguna` → `403` untuk `pengguna1` dan `200` untuk `admin`) | Akses halaman privat tanpa sesi, `POST` API tanpa sesi (verifikasi 0 baris baru di DB), akses endpoint admin oleh pengguna biasa (verifikasi tidak ada kebocoran email) |
| **Fitur Inti Pendukung (Unggah Dokumen, Cuaca Eksternal, Permintaan Sampel)** | `app/[lang]/(legacy)/unggah/actions.test.ts`, `lib/eksternal/cuaca.test.ts`, `app/[lang]/(public)/contact/actions.test.ts` | — | — | Unggah tanpa sesi, duplikasi judul, respons Open-Meteo 503/timeout/skema berubah, formulir sampel tidak valid |

### Alasan Pemilihan Lapisan Pengujian
- **Unit Test**: Cepat (milidetik) dan terisolasi dari basis data/jaringan; ideal untuk menguji semua batas validasi Zod (`z.strictObject`, `.trim()` sebelum `.min(3)`), matriks izin RBAC (`true`/`false`), dan perilaku Server Action terhadap mock sesi/DAL.
- **Integration Test**: Memverifikasi perilaku kueri Prisma 7 (`findMany`, `findFirst`, `deleteMany`) dan integrasi Better Auth secara nyata terhadap PostgreSQL (`produk_uji`) sehingga bug integrasi seperti ketidakcocokan enum `Role` dapat tertangkap lebih awal.
- **End-to-End Test (Playwright)**: Memverifikasi alur nyata dari browser Chromium melewati `proxy.ts`, Server Components, Server Actions, cookie sesi `HttpOnly`, hingga Route Handler API v1 pada server produksi (`next build && next start -p 3100`).

---

## 2. Konfigurasi dan Data Uji

- **Dua Project Vitest (`vitest.config.mts`)**:
  - `unit`: lingkungan `jsdom` untuk `{lib,app,components}/**/*.test.{ts,tsx}` dengan `@vitejs/plugin-react` dan `vite-tsconfig-paths`.
  - `integrasi`: lingkungan `node` untuk `tests/integrasi/**/*.test.ts` dengan `env: loadEnv(mode, process.cwd(), "")`, `setupFiles: ["./tests/setup-integrasi.ts"]`, dan **`fileParallelism: false`**.
- **Alasan `fileParallelism: false` (dan `workers: 1` di Playwright)**: Seluruh pengujian integrasi dan E2E berbagi satu basis data uji PostgreSQL (`produk_uji`). Eksekusi paralel antar berkas dapat menyebabkan kondisi balap (*race condition*) saat `bersihkanDb()` menghapus baris yang sedang diuji berkas lain.
- **Basis Data Terpisah (`produk_uji`) dan Penjaga Berlapis**:
  - Konfigurasi uji dipisahkan di `.env.test` (diabaikan oleh `.gitignore`; templat aman disimpan di `.env.test.example`).
  - Tiga lapis penjaga menolak berjalan bila nama basis data pada `DATABASE_URL` tidak memuat `_uji` (tanpa mencetak isi URL):
    1. `scripts/cek-db-uji.ts` (dijalankan sebelum `prisma migrate reset` pada skrip `db:uji`).
    2. `tests/setup-integrasi.ts` (berjalan sebelum suite integrasi Vitest, ditambah `vi.mock("server-only", () => ({}))` dan `prisma.$disconnect()` di `afterAll`).
    3. `tests/fixture.ts` (`bersihkanDb`, `buatAkunUji`, `buatItemUji`) dan `prisma/seed-uji.ts`.
- **Fixture & Seed Data Uji**:
  - `tests/fixture.ts` dan `prisma/seed-uji.ts` menggunakan akun rekaan berdomain `@uji.local` (`pengguna1@uji.local`, `pengguna2@uji.local`, `admin@uji.local`) dengan kata sandi dari variabel lingkungan `SANDI_UJI`.
  - `prisma/seed-uji.ts` membuat instans `PrismaClient` (`@prisma/adapter-pg`) dan `betterAuth` secara lokal agar dapat dijalankan lewat `tsx` tanpa menghapus `import "server-only"` dari kode produk (`src/lib/db.ts`), lalu menanam item `"9001"` (milik `pengguna1`) dan `"9002"` (milik `pengguna2`).
- **`storageState` (`e2e/auth.setup.ts`)**: Project `setup` login satu kali per akun melalui `/masuk` dan menyimpan cookie sesi ke `playwright/.auth/<akun>.json` (tidak terlacak Git). Project `chromium` bergantung pada `setup` dan memuat `storageState` per peran sehingga pengujian lebih cepat dan deterministik.
- **`webServer` (`playwright.config.ts`)**: Menjalankan `npm run build && npx next start -p 3100` dengan `url: "http://localhost:3100/masuk"`, `timeout: 180_000`, dan `reuseExistingServer: !process.env.CI`, sehingga E2E selalu menguji hasil build produksi terbaru pada port terisolasi (`3100`).

---

## 3. Hasil Vitest

### Keluaran Asli `npm run test:cakupan` (Unit + Integrasi)

```text
> my-app@0.1.0 test:cakupan
> vitest run --coverage

 RUN  v5.1.2 C:/Users/lenovo/Documents/BAGAS/PEMWEB/my-app-export
      Coverage enabled with v8

 ✓  unit  app/(auth)/actions.test.ts (9 tests) 23ms
 ✓  unit  app/dasbor/actions.test.ts (6 tests) 25ms
 ✓  unit  lib/schema.test.ts (11 tests) 34ms
 ✓  unit  lib/dal.test.ts (5 tests) 16ms
 ✓  unit  app/[lang]/(legacy)/unggah/actions.test.ts (4 tests) 58ms
 ✓  unit  lib/eksternal/cuaca.test.ts (4 tests) 16ms
 ✓  unit  lib/otorisasi.test.ts (10 tests) 10ms
 ✓  unit  app/[lang]/(public)/contact/actions.test.ts (2 tests) 17ms
 ✓  integrasi  tests/integrasi/dal-item.test.ts (6 tests) 3257ms
   ✓ Integrasi DAL item (lib/layanan/item.ts) pada basis data uji (6)
     ✓ daftarItemMilik hanya mengembalikan item milik pemanggil 1149ms
     ✓ daftarItemMilik untuk ADMIN mengembalikan semua item lintas pengguna 428ms
     ✓ ambilItemMilik mengembalikan item saat diakses oleh pemiliknya sendiri 376ms
     ✓ ambilItemMilik menghasilkan null saat pengguna lain mencoba mengambil item bukan miliknya 476ms
     ✓ hapusItemMilik terhadap item milik orang lain tidak menghapus apa pun 384ms
     ✓ hapusItemMilik menghapus item milik pemanggil sendiri 438ms

 Test Files  9 passed (9)
      Tests  57 passed (57)
   Duration  25.54s
```

### Bukti Uji Merah 1 (Unit Test — Manipulasi `pemilikId` pada Server Action `buatItem`)

Perubahan sementara pada `app/dasbor/actions.ts`: mengganti sumber `id` pemilik menjadi `String(formData.get("pemilikId"))`.

```text
> my-app@0.1.0 test:unit
> vitest run --project unit

 ❯  unit  app/dasbor/actions.test.ts (6 tests | 1 failed) 24ms
   ❯ Server Action buatItem (3)
     ✓ menolak permintaan tanpa sesi dan tidak memanggil DAL 5ms
     × mengambil pemilik dari sesi walaupun formulir mengirim pemilikId lain 13ms
     ✓ menolak data formulir yang tidak lolos validasi Zod tanpa memanggil DAL 1ms

⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
FAIL   unit  app/dasbor/actions.test.ts > Server Action buatItem > mengambil pemilik dari sesi walaupun formulir mengirim pemilikId lain
AssertionError: expected "vi.fn()" to be called with arguments: [ { id: 'user-sesi-1', …(1) }, …(1) ]

Received:
  1st vi.fn() call:
@@ -1,8 +1,8 @@
  [
    {
-     "id": "user-sesi-1",
+     "id": "penyerang-999",
      "peran": "PENGGUNA",
    },

 Test Files  1 failed | 2 passed (3)
      Tests  1 failed | 26 passed (27)
```

Setelah kode dikembalikan ke `hasil.pengguna`, seluruh unit test kembali hijau (`27 passed`).

### Bukti Uji Merah 2 (Integration Test — Penghapusan Filter Kepemilikan pada `ambilItemMilik`)

Perubahan sementara pada `lib/layanan/item.ts`: menghapus `...cakupanItem(p)` dari `where` pada `ambilItemMilik`.

```text
> my-app@0.1.0 test:integrasi
> vitest run --project integrasi

 ❯  integrasi  tests/integrasi/dal-item.test.ts (6 tests | 1 failed) 2896ms
   ❯ Integrasi DAL item (lib/layanan/item.ts) pada basis data uji (6)
     ✓ daftarItemMilik hanya mengembalikan item milik pemanggil 616ms
     ✓ daftarItemMilik untuk ADMIN mengembalikan semua item lintas pengguna 385ms
     ✓ ambilItemMilik mengembalikan item saat diakses oleh pemiliknya sendiri 282ms
     × ambilItemMilik menghasilkan null saat pengguna lain mencoba mengambil item bukan miliknya 348ms
     ✓ hapusItemMilik terhadap item milik orang lain tidak menghapus apa pun 717ms
     ✓ hapusItemMilik menghapus item milik pemanggil sendiri 544ms

⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
FAIL   integrasi  tests/integrasi/dal-item.test.ts > Integrasi DAL item (lib/layanan/item.ts) pada basis data uji > ambilItemMilik menghasilkan null saat pengguna lain mencoba mengambil item bukan miliknya
AssertionError: expected { …(19) } to be null

- Expected:
null

+ Received:
{
  "id": "cmxyii6ah0005hctigsfq2aoj",
  "pemilikId": "hrsGos9CxnvCie5d5l4Y1qmcXrqfHhOA",
  "title": "Dokumen Rahasia P2",
  ...
}

 Test Files  1 failed (1)
      Tests  1 failed | 5 passed (6)
```

Setelah filter `...cakupanItem(p)` dikembalikan, seluruh integration test kembali hijau (`6 passed`).

---

## 4. Hasil Playwright

### Keluaran Asli `npx playwright test`

```text
Running 9 tests using 1 worker

  ok 1 [setup] › e2e\auth.setup.ts:14:3 › autentikasi pengguna1 (2.1s)
  ok 2 [setup] › e2e\auth.setup.ts:14:3 › autentikasi pengguna2 (820ms)
  ok 3 [setup] › e2e\auth.setup.ts:14:3 › autentikasi admin (873ms)
  ok 4 [chromium] › e2e\akses.spec.ts:28:3 › Kontrol akses tanpa login › GET /dasbor tanpa login dialihkan ke /masuk (307ms)
  ok 5 [chromium] › e2e\akses.spec.ts:36:3 › Kontrol akses tanpa login › POST /api/v1/documents tanpa login menghasilkan 401 dan tidak menambah data di basis data (124ms)
  ok 6 [chromium] › e2e\akses.spec.ts:60:3 › Kontrol akses pengguna1 (peran PENGGUNA) › GET /api/v1/pengguna sebagai pengguna1 menghasilkan 403 dan tidak memuat email (85ms)
  ok 7 [chromium] › e2e\akses.spec.ts:71:3 › Kontrol akses pengguna1 (peran PENGGUNA) › GET /api/v1/items/9002 sebagai pengguna1 menghasilkan 404 dan tidak memuat judul item pengguna2 (29ms)
  ok 8 [chromium] › e2e\akses.spec.ts:85:3 › Kontrol akses admin (peran ADMIN) › GET /api/v1/pengguna sebagai admin menghasilkan 200 (kontrol positif) (18ms)
  ok 9 [chromium] › e2e\item.spec.ts:5:1 › pengguna1 menambah item lewat formulir dan tampil di daftar item dasbor (337ms)

  9 passed (25.8s)
```

### Tabel Status Diharapkan vs Aktual

| Skenario | Akun | Status / Hasil Diharapkan | Status / Hasil Aktual | Kesimpulan |
|---|---|---|---|---|
| `GET /dasbor` | Tanpa login | Dialihkan ke `/masuk` | Dialihkan ke `/masuk`, heading `Masuk` tampil | **Lulus** |
| `POST /api/v1/documents` | Tanpa login | `401` dan tidak ada baris baru di DB | `401`, jumlah baris di `documents` = `0` | **Lulus** |
| `GET /api/v1/pengguna` | `pengguna1` | `403` dan tidak memuat email | `403`, teks respons tidak mengandung `@uji.local` | **Lulus** |
| `GET /api/v1/items/9002` | `pengguna1` | `404` dan tidak memuat judul item `pengguna2` | `404`, tidak mengandung `"Invoice Rahasia Toraja 9002"` | **Lulus** |
| `GET /api/v1/pengguna` | `admin` | `200` (kontrol positif) | `200`, memuat `pengguna1@uji.local`, `pengguna2@uji.local`, `admin@uji.local` | **Lulus** |
| Tambah item via formulir `/dasbor` | `pengguna1` | Item baru tersimpan dan tampil di daftar | `"Sertifikat E2E Kopi Kintamani"` & `"Bali Kintamani"` tampil | **Lulus** |

### Tempat Tangkapan Layar (Diisi Mandiri oleh Mahasiswa)

- **Laporan HTML Playwright (`npx playwright show-report`)**:
  `<!-- Tambahkan tangkapan layar laporan Playwright di sini, mis. ![Laporan Playwright](./playwright-report.png) -->`
- **Laporan HTML Cakupan Vitest (`coverage/index.html`)**:
  `<!-- Tambahkan tangkapan layar cakupan kode di sini, mis. ![Laporan Cakupan](./coverage-report.png) -->`

---

## 5. Cakupan Kode dan Audit Dependensi

### Ringkasan Cakupan (`@vitest/coverage-v8`)

| Metrik | Hasil Aktual | Ambang Minimal | Status |
|---|---|---|---|
| Statements | `92.7%` | — | Memenuhi |
| Branches | `84.72%` | `60%` | **Lulus** |
| Functions | `86.36%` | — | Memenuhi |
| Lines | `93.33%` | `70%` | **Lulus** |

### Analisis Baris yang Belum Tercakup
- `app/dasbor/actions.ts` (baris `28, 68`): cabang penolakan `!boleh(hasil.pengguna, "item:buat")` (saat ini semua peran `PENGGUNA` dan `ADMIN` memiliki izin `item:buat`) serta cabang gagal validasi `SkemaHapusItem` ketika `id` kosong.
- `app/(auth)/actions.ts` (baris `39, 54`): fallback pesan galat default ketika `issues[0]` atau `err.message` kosong.
- `app/[lang]/(legacy)/unggah/actions.ts` (baris `37, 48, 81`): cabang `catatan` kosong (`undefined`/`null`) dan iterasi issue ganda pada field yang sama.
- `lib/eksternal/cuaca.ts` (baris `55`): cabang `catch` ketika objek yang dilempar bukan instans `Error`.
- `lib/layanan/item.ts` (baris `54`): cabang fallback `data.sizeKB ?? 0` (fixture selalu memasok `sizeKB`).
- `lib/layanan/document.ts` (baris `8-16`) & `lib/data.ts` (baris `4-63`): modul data statis/cache publik (`"use cache"`) yang diuji di tingkat aplikasi/build dan tidak menjadi logika otorisasi inti.

### Tindak Lanjut Audit Dependensi (`npm audit --omit=dev --audit-level=high`)
- **Bukti tersimpan di**: `docs/bukti/audit-modul-12.txt` (kode keluar akhir: `1`).
- **Perbaikan langsung**: `npm audit fix` (tanpa `--force`) memperbaiki kerentanan **critical** pada `cross-spawn` (`7.0.0 - 7.1.0`).
- **Temuan residual (`4 high`)** yang memerlukan `--force` (menurunkan `prisma@7.10.1` ke `prisma@6.19.3` — *breaking downgrade*):
  1. `effect <=3.22.0` via `@prisma/config` → `prisma` (ReDoS pada `Schema.TemplateLiteral`, hanya berjalan di CLI konfigurasi Prisma, tidak memproses input pengguna saat runtime).
  2. `mysql2 <=3.24.6` via `prisma` (SQL injection mode MySQL `NO_BACKSLASH_ESCAPES`, tidak berlaku karena aplikasi hanya memakai PostgreSQL melalui `@prisma/adapter-pg` dan `pg`).
- Penjelasan lengkap alasan penundaan dan mitigasi telah dicatat pada `docs/keamanan.md` Bagian 6.

### Konfigurasi `.github/dependabot.yml`

```yaml
version: 2
updates:
  - package-ecosystem: "npm"
    directory: "/"
    schedule:
      interval: "weekly"
    open-pull-requests-limit: 5
```

---

## 6. Kendala dan Penyelesaian

1. **Konflik peer dependency `@vitejs/plugin-react@6` dengan `vite@6.4.6`**:
   - *Penyelesaian*: Memasang `@vitejs/plugin-react@^5.2.0` yang mendukung `vite@^6.0.0` tanpa menaikkan versi mayor `vite`.
2. **Konflik binari `dotenv` (`dotenv@18` menimpa `dotenv-cli`)**:
   - *Penyelesaian*: Menggunakan binari eksplisit `dotenv-cli -e .env.test -- ...` pada skrip `db:uji` di `package.json`.
3. **Ketidakcocokan nilai enum `Role` di `lib/auth.ts` saat `auth.api.signUpEmail`**:
   - *Penyelesaian*: Memperbaiki `additionalFields.role` di `lib/auth.ts` agar memakai `["EXPORTER", "VERIFIER", "ADMIN"]` dengan `defaultValue: "EXPORTER"` sesuai `prisma/schema.prisma`, sementara `lib/dal.ts` tetap memetakan peran non-`ADMIN` ke `"PENGGUNA"`.
4. **Prisma menolak `migrate reset --force` saat dijalankan agen AI dan ketiadaan folder `prisma/migrations`**:
   - *Penyelesaian*: Pengguna menjalankan `npm run db:uji` sendiri di terminal lokal, lalu skrip `db:uji` dilengkapi `dotenv-cli -e .env.test -- prisma db push` setelah `migrate reset --force` agar tabel dibuat ulang sebelum `prisma/seed-uji.ts`.
5. **Gagal `next build` pada rute `(auth)` dan `dasbor` (Next.js 16 + `cacheComponents: true`)**:
   - *Penyelesaian*: Menambahkan root layout `app/(auth)/layout.tsx` dan `app/dasbor/layout.tsx`, menghapus `export const dynamic = "force-dynamic"` di `app/dasbor/page.tsx` dan membungkus konten asinkron dalam `<Suspense>`, serta memperbaiki pengecekan null `user.passwordHash` di `app/api/v1/auth/login/route.ts`.
6. **Timeout `webServer` Playwright pada `http://localhost:3100`**:
   - *Penyelesaian*: Rute `/` tidak memiliki `app/page.tsx` sehingga mengembalikan `404`. `webServer.url` diarahkan ke `http://localhost:3100/masuk` yang mengembalikan `200 OK`.
7. **Galat ESM `Cannot use 'import.meta' outside a module` di `e2e/akses.spec.ts`**:
   - *Penyelesaian*: Mengganti impor `src/generated/prisma/client` di runner CJS Playwright dengan klien `pg` langsung (tetap disertai penjaga `_uji`) untuk memverifikasi jumlah baris `documents` setelah `POST` 401.

---

## 7. Catatan Pemanfaatan AI

- **Alat yang digunakan**: Antigravity (asisten pengodean agentik berbasis AI).
- **Perintah utama yang dijalankan**: `npm ci`, `npx prisma generate`, `npm run test:unit`, `npm run test:integrasi`, `npm run test:cakupan`, `npx playwright test`, `npm run lint`, `npx tsc --noEmit`, `npm audit --omit=dev --audit-level=high`, `npm audit fix`.
- **Bagian yang dibantu AI**: Pemetaan struktur repo, konfigurasi `vitest.config.mts`, `playwright.config.ts`, `scripts/cek-db-uji.ts`, `prisma/seed-uji.ts`, `tests/setup-integrasi.ts`, `tests/fixture.ts`, seluruh berkas uji unit/integrasi/E2E, perbaikan bug produk yang ditemukan saat uji/build, `.github/dependabot.yml`, serta penyusunan draf dokumen teknis.
- **Cara verifikasi**: Setiap perubahan diverifikasi langsung melalui eksekusi perintah nyata di terminal (`vitest`, `playwright`, `eslint`, `tsc`, `npm audit`), pembuktian dua skenario **uji merah** (manipulasi `pemilikId` pada Server Action dan penghapusan filter kepemilikan pada DAL), serta peninjauan bahwa `playwright/.auth/` dan `.env.test` tidak terlacak Git.
