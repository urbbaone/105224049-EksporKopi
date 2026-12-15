# Dokumen Teknis Modul 11 — Laboratorium Keamanan Aplikasi Web

Nama/NIM   : Bagas Efriliyanto Setiawan / 105224049
Repositori : https://github.com/urbbaone/105224049-EksporKopi

## 1. Pernyataan Batas Etis dan Lingkungan Uji

Seluruh pengujian keamanan pada Modul 11 ini dilakukan secara eksklusif pada lingkungan pengembangan lokal (`http://localhost:3000`) menggunakan data dan akun sintetis. Tidak ada pengujian yang diarahkan ke sistem produksi, layanan eksternal, maupun data pengguna nyata.

### Spesifikasi Lingkungan Uji
- **Target URL**: `http://localhost:3000`
- **Runtime**: Node.js `v26.7.0`
- **Framework**: Next.js `^16.5.0` (Turbopack)
- **Autentikasi**: Better Auth `^1.7.30` (terpasang di `package.json`), dengan rute autentikasi aktif proyek pada `/api/v1/auth/*`
- **Database & ORM**: PostgreSQL dengan `@prisma/client` `^7.10.1` (`prisma/schema.prisma`)
- **Test Runner**: Vitest `^5.1.2`

### Daftar Akun Sintetis
| Nama | Email | Peran (`Role`) | Keterangan |
| :--- | :--- | :--- | :--- |
| Ani | `ani@contoh.test` | `EXPORTER` | Pemilik dokumen uji |
| Budi | `budi@contoh.test` | `EXPORTER` | Pengguna lain untuk uji IDOR |
| Admin | `admin@contoh.test` | `ADMIN` | Administrator sistem |

## 2. Matriks Akses dan Uji Akses Tidak Sah

### Matriks Akses (RBAC & Kepemilikan)
| Endpoint | `EXPORTER` (Pemilik) | `EXPORTER` (Bukan Pemilik) | `VERIFIER` | `ADMIN` |
| :--- | :--- | :--- | :--- | :--- |
| `GET /api/v1/documents` | `200 OK` | `200 OK` | `200 OK` | `200 OK` |
| `POST /api/v1/documents` | `201 Created` | - | `201 Created` | `201 Created` |
| `PATCH /api/v1/documents/[id]` | `200 OK` (field non-status) | `403 Forbidden` | `200 OK` (verifikasi) | `200 OK` |
| `POST /api/v1/documents/[id]/verify` | `403 Forbidden` | `403 Forbidden` | `200 OK` | `200 OK` |

### Skenario dan Hasil Uji IDOR (`PATCH`)
- **Sebelum Perbaikan**: Ketika pemeriksaan kepemilikan (`canUpdateDocument`) dinonaktifkan sementara pada `app/api/v1/documents/[id]/route.ts`, pengguna lain (Budi) yang sudah login dapat melewati pemeriksaan sesi. Pada pengujian `curl` terhadap `doc_ani_001` (yang belum tersedia di tabel `documents`), output disimpan ke `docs/bukti/a01-sebelum.txt`.
  - `[TODO: isi hasil tangkapan layar / output terminal lokal jika pengujian dilakukan terhadap dokumen Ani yang sudah ada di DB untuk status 200 OK]`
- **Sesudah Perbaikan**: Pemeriksaan `canUpdateDocument(auth.user, existing, { status })` diaktifkan kembali pada `app/api/v1/documents/[id]/route.ts`. Jika `auth.user.id !== existing.ownerId` dan peran bukan `ADMIN`, server menolak permintaan dengan `403 Forbidden` serta mencatat event `ACCESS_DENIED_IDOR` melalui `recordSecurityEvent`. Bukti `curl` disimpan di `docs/bukti/a01-sesudah.txt`.

### Keluaran Terminal `npx vitest run tests/api/item-idor.test.ts`
```text
 RUN  v5.1.2 C:/Users/lenovo/Documents/BAGAS/PEMWEB/my-app-export

 ✓ tests/api/item-idor.test.ts (3 tests) 23ms

 Test Files  1 passed (1)
      Tests  3 passed (3)
```

## 3. Analisis dan Mitigasi Injection (A05)

### SQL Injection
Pada proyek ini, seluruh kueri database menggunakan Prisma ORM (`src/lib/db.ts`) dengan model `Document`. Pemindaian `git grep -n "dangerouslySetInnerHTML\|queryRawUnsafe"` memastikan **tidak ada** penggunaan `$queryRawUnsafe` pada kode aplikasi.
- `[TODO: isi hasil tangkapan layar / output terminal lokal untuk docs/bukti/a05-sql-sebelum.txt dan docs/bukti/a05-sql-sesudah.txt jika melakukan simulasi $queryRawUnsafe pada endpoint pencarian]`

### Cross-Site Scripting (XSS)
Pemindaian `git grep -n "dangerouslySetInnerHTML\|queryRawUnsafe"` memastikan **tidak ada** penggunaan `dangerouslySetInnerHTML` di seluruh kode aplikasi. React secara default melakukan *escaping* terhadap seluruh ekspresi JSX (`{document.title}`, `{document.notes}`), sehingga payload skrip ditampilkan sebagai teks biasa.
- `[TODO: isi hasil tangkapan layar / output terminal lokal untuk bukti dialog alert sebelum perbaikan dan tampilan teks aman sesudah perbaikan jika melakukan simulasi Stored XSS]`

## 4. Konfigurasi dan Rantai Pasok (A02, A03)

### Security Headers (`next.config.ts`)
Konfigurasi header keamanan pada `next.config.ts` menerapkan:
- `X-Frame-Options: DENY` — mencegah *clickjacking* dengan melarang halaman dimuat dalam `<iframe>`.
- `X-Content-Type-Options: nosniff` — mencegah *MIME-type sniffing* oleh browser.
- `Referrer-Policy: strict-origin-when-cross-origin` — membatasi informasi `Referer` yang dikirim ke origin lain.
- `Permissions-Policy: camera=(), microphone=(), geolocation=()` — menonaktifkan akses API browser sensitif yang tidak diperlukan.

- `[TODO: isi hasil tangkapan layar / output terminal lokal keluaran skrip cek-header.mjs sebelum dan sesudah penerapan security headers]`
- `[TODO: isi rincian kebijakan Content-Security-Policy (CSP) jika ditambahkan ke next.config.ts atau middleware]`

### Pemeriksaan Secrets & Dependensi (`npm audit`)
- Direktori `.lab/` (tempat penyimpanan cookie sesi `.lab/ani.txt`, `.lab/budi.txt`) telah ditambahkan ke `.gitignore` agar tidak pernah masuk ke riwayat Git.
- `[TODO: isi hasil tangkapan layar / output terminal lokal untuk pemeriksaan secrets dan keluaran npm audit sebelum serta sesudah mitigasi]`

## 5. Autentikasi dan Log (A07, A09)

### Uji Rate Limiting / Brute-Force Login (8 Percobaan Beruntun)
- `[TODO: isi hasil tangkapan layar / output terminal lokal tabel kode status HTTP untuk 8 percobaan login beruntun sebelum dan sesudah rate limiting]`

### Logging Terstruktur & Redaksi Data Sensitif
Proyek ini menggunakan `recordSecurityEvent` (`src/lib/security/detector.ts`) dan `maskEmail` (`src/lib/security/data-protection.ts`) untuk mencatat kejadian keamanan seperti `AUTH_REGISTER_CONFLICT`, `AUTH_UNAUTHENTICATED`, `ACCESS_DENIED_IDOR`, dan `ACCESS_DENIED_RBAC`.
- **Data yang sengaja tidak dicatat (*redacted/omitted*)**: password plaintext, hash password, token sesi, cookie sesi, serta private key kriptografi.

## 6. Ringkasan Risiko

Daftar risiko keamanan aplikasi mengacu pada tabel risiko di [docs/keamanan.md](../keamanan.md).

### Risiko Residual & Rencana Mitigasi
1. **Ketidaksesuaian endpoint `POST /api/v1/documents` pada lingkungan lokal** (mengembalikan `500` karena perbedaan kolom tabel `documents` di database lokal) — *Mitigasi*: sinkronisasi migrasi Prisma (`prisma migrate deploy` / `prisma db push`) pada lingkungan uji.
2. **Penambahan kebijakan Content-Security-Policy (CSP)** yang ketat pada `next.config.ts` — *Mitigasi*: mengonfigurasi direktif `default-src 'self'` dan `script-src` sesuai kebutuhan aset aplikasi.

## 7. Catatan Pemanfaatan AI

- **Alat AI yang digunakan**: Asisten AI (Antigravity).
- **Ringkasan perintah/prompt**: Persiapan branch dan lingkungan uji Modul 11, pengujian IDOR pada endpoint `PATCH`, pembuatan uji regresi Vitest (`tests/api/item-idor.test.ts`), pemindaian A05 (`git grep`), serta penyusunan dokumen teknis `docs/praktikum 11/modul-11.md`.
- **Verifikasi manual**: Memeriksa langsung versi dependensi di `package.json`, membaca `prisma/schema.prisma`, `next.config.ts`, dan `app/api/v1/documents/[id]/route.ts`, serta menjalankan `npx vitest run tests/api/item-idor.test.ts` (3/3 lulus) dan `git grep` secara lokal.
