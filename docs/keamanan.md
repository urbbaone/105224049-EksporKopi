# Dokumentasi Keamanan Aplikasi — Milestone 3 (`v0.3`)

**Produk:** Nusantara Coffee Export — Secure Document Platform  
**Versi:** `v0.3`  
**Tanggal:** Desember 2026  

---

## 1. Arsitektur Autentikasi dan Manajemen Sesi

Aplikasi menerapkan autentikasi berbasis akun pengguna (`User` di PostgreSQL via Prisma) dan pengelolaan sesi tanpa menyimpan kredensial pada sisi klien:

1. **Penyimpanan Kata Sandi (`src/lib/auth/password.ts`)**:
   - Menggunakan fungsi derivasi kunci lambat **PBKDF2-HMAC-SHA512** (`100.000` iterasi, salt acak `16 byte` dari CSPRNG `crypto.randomBytes`, panjang kunci `32 byte`).
   - Verifikasi kata sandi dan tanda tangan token menggunakan `crypto.timingSafeEqual` untuk mencegah *timing side-channel attack*.
2. **Token Sesi & Cookie (`src/lib/auth/session.ts`)**:
   - Token sesi berisi payload (`id`, `email`, `name`, `role`, `iat`, `exp`) yang dienkode Base64URL dan ditandatangani dengan **HMAC-SHA256** menggunakan `SESSION_SECRET` dari *environment variable*.
   - Cookie `nce_session` disetel dengan atribut **`HttpOnly`**, **`SameSite=Lax`**, **`Path=/`**, masa berlaku **24 jam**, dan **`Secure`** pada lingkungan produksi.
   - Endpoint API juga mendukung header `Authorization: Bearer <token>` untuk kebutuhan klien API dan pengujian otomatis.

---

## 2. Matriks Hak Akses (RBAC) dan Kontrol Kepemilikan Data

Sistem menerapkan **tiga peran** (`EXPORTER`, `VERIFIER`, `ADMIN`) dengan prinsip *Least Privilege*:

| Sumber Daya / Aksi | Guest (Tanpa Sesi) | `EXPORTER` (Pemilik) | `EXPORTER` (Bukan Pemilik) | `VERIFIER` (QC) | `ADMIN` |
| :--- | :---: | :---: | :---: | :---: | :---: |
| `POST /api/v1/auth/register` & `login` | Allow | Allow | Allow | Allow | Allow |
| `GET /api/v1/auth/me` | **401** | 200 | 200 | 200 | 200 |
| `GET /api/v1/cuaca` | 200 / 503 | 200 / 503 | 200 / 503 | 200 / 503 | 200 / 503 |
| `GET /api/v1/documents` (Daftar) | **401** | 200 (Hanya milik sendiri) | — | 200 (Semua) | 200 (Semua) |
| `POST /api/v1/documents` | **401** | 201 (`status` dipaksa `Pending`) | — | 201 | 201 |
| `GET /api/v1/documents/[id]` | **401** | 200 | **403 (IDOR)** | 200 | 200 |
| `PATCH /api/v1/documents/[id]` (Metadata) | **401** | 200 | **403 (IDOR)** | 200 | 200 |
| `PATCH /api/v1/documents/[id]` (Ubah `status`) | **401** | **403 (RBAC)** | **403** | 200 | 200 |
| `DELETE /api/v1/documents/[id]` | **401** | 204 | **403 (IDOR)** | **403 (RBAC)** | 204 |
| Server Action `unggahDokumen` | Ditolak | Sukses (`ownerId = user.id`) | — | Sukses | Sukses |
| Rute UI `/[lang]/dashboard`, `/documents`, `/upload`, `/unggah` | Redirect `/login` | Allow | — | Allow | Allow |

### Kontrol Kepemilikan Objek (IDOR Prevention)
- Setiap dokumen baru yang dibuat melalui `POST /api/v1/documents`, `POST /api/documents`, atau Server Action `unggahDokumen` secara otomatis merekam `ownerId = user.id` dari sesi terverifikasi di server (tidak pernah memercayai input `ownerId` dari klien).
- Pemeriksaan kepemilikan (`canReadDocument`, `canUpdateDocument`, `canDeleteDocument` pada `src/lib/auth/rbac.ts`) dieksekusi di **sisi server** pada seluruh Route Handler sebelum mengembalikan data atau melakukan mutasi.

---

## 3. Identifikasi Risiko Keamanan (OWASP Top 10:2025) & Mitigasi

| Kategori OWASP Top 10:2025 | Ancaman Spesifik pada Produk | Kontrol Mitigasi & Alasan Pemilihan | Bukti Implementasi |
| :--- | :--- | :--- | :--- |
| **A01:2025 — Broken Access Control** | Akses endpoint dokumen tanpa login, eskalasi peran saat registrasi (*mass assignment*), eksportir memverifikasi dokumen sendiri, atau IDOR membaca/mengubah/menghapus dokumen eksportir lain. | Pemeriksaan sesi (`requireAuth`), RBAC per aksi (`canUpdateDocument`, `canDeleteDocument`), pembatasan `ownerId` pada query Prisma, dan penetapan `role: "EXPORTER"` secara paksa pada registrasi. | `src/lib/auth/rbac.ts`, `app/api/v1/documents/**`, `app/api/documents/**`, `proxy.ts`, `tests/security/access-control.test.ts` |
| **A02:2025 — Security Misconfiguration** | Kebocoran informasi stack trace pada error API, cookie sesi tidak terlindungi, atau header keamanan HTTP tidak terpasang (clickjacking/MIME sniffing). | Format error terstruktur RFC 9457 (`application/problem+json`) tanpa stack trace ke klien, cookie `HttpOnly` + `SameSite=Lax`, serta security headers (`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`). | `src/lib/api/problem.ts`, `src/lib/auth/session.ts`, `next.config.ts` |
| **A04:2025 — Cryptographic Failures** | Penyimpanan kata sandi plaintext/hash lemah atau kebocoran secret melalui repository, serta pembandingan token rentan *timing attack*. | PBKDF2-HMAC-SHA512 `100.000` iterasi + CSPRNG salt `16 byte`, tanda tangan sesi HMAC-SHA256 dengan `timingSafeEqual`, dan seluruh secret disimpan pada `.env` (bukan repo). | `src/lib/crypto/kdf.ts`, `src/lib/crypto/hash.ts`, `src/lib/auth/password.ts`, `.env.example` |
| **A05:2025 — Injection** | SQL injection atau manipulasi tipe payload/query parameter pada endpoint API dan Server Actions. | Seluruh kueri basis data menggunakan Prisma ORM (*parameterized queries*), disertai validasi ketat skema Zod di sisi server untuk body JSON, query string, path parameter `id`, dan `FormData`. | `src/lib/api/document-schema.ts`, `src/lib/api/auth-schema.ts`, `app/[lang]/(legacy)/unggah/actions.ts` |
| **A07:2025 — Authentication Failures** | Brute-force/enumerasi akun pada endpoint login, penerimaan sesi kadaluwarsa/dimodifikasi, atau celah pada rute Server Action. | Pesan error generik pada login gagal (`401` tanpa membocorkan keberadaan email), verifikasi masa berlaku `exp` & HMAC token sesi, serta pemeriksaan `getCurrentUser()` pada Server Action. | `app/api/v1/auth/login/route.ts`, `src/lib/auth/session.ts`, `app/[lang]/(legacy)/unggah/actions.ts` |
| **A10:2025 — Mishandling of Exceptional Conditions** | Kegagalan layanan eksternal Open-Meteo (timeout/503/perubahan skema) menyebabkan crash pada UI atau endpoint API. | `AbortSignal.timeout(3000)`, validasi skema respons Zod pada `ambilCuaca()`, respons `503 Problem Details` pada `/api/v1/cuaca`, serta indikator loading & tombol coba lagi di `WeatherWidget`. | `lib/eksternal/cuaca.ts`, `app/api/v1/cuaca/route.ts`, `src/components/WeatherWidget.tsx`, `tests/eksternal/cuaca.test.ts` |

---

## 4. Laporan Pengujian Keamanan (Vitest — Data Sintetis)

Seluruh pengujian dijalankan menggunakan data sintetis (`@sintetis.test`, `@test.local`) pada basis data pengujian terisolasi (`produk_test`) melalui `npm run test:run`:

| ID Uji | Skenario Pengujian | Hasil yang Diharapkan | Hasil Aktual | Status |
| :--- | :--- | :--- | :--- | :---: |
| **SEC-01** | `GET /api/v1/documents` tanpa cookie/token sesi | `401 Unauthorized` (`application/problem+json`), tanpa kebocoran data | `401 Unauthorized` (`application/problem+json`) | **PASS** |
| **SEC-02** | `POST /api/v1/documents` tanpa sesi | `401 Unauthorized` (`application/problem+json`) | `401 Unauthorized` | **PASS** |
| **SEC-03** | `GET /api/v1/auth/me` tanpa sesi | `401 Unauthorized` (`application/problem+json`) | `401 Unauthorized` | **PASS** |
| **SEC-04** | Server Action `unggahDokumen` dipanggil tanpa sesi | Ditolak (`sukses: false`, pesan autentikasi) | Ditolak dengan pesan autentikasi | **PASS** |
| **SEC-05** | `EXPORTER B` mengambil daftar `GET /api/v1/documents` saat ada dokumen `EXPORTER A` | `200 OK` dengan array `data` kosong (dokumen A tidak bocor) | `200 OK`, `data.length === 0` | **PASS** |
| **SEC-06** | `EXPORTER B` mengakses `GET /api/v1/documents/[id]` milik `EXPORTER A` (IDOR) | `403 Forbidden` (`application/problem+json`) | `403 Forbidden` (`application/problem+json`) | **PASS** |
| **SEC-07** | `EXPORTER B` mengubah `PATCH /api/v1/documents/[id]` milik `EXPORTER A` (IDOR) | `403 Forbidden` | `403 Forbidden` | **PASS** |
| **SEC-08** | `EXPORTER B` menghapus `DELETE /api/v1/documents/[id]` milik `EXPORTER A` (IDOR) | `403 Forbidden` | `403 Forbidden` | **PASS** |
| **SEC-09** | `EXPORTER A` mencoba mengubah `status: "Verified"` pada dokumennya sendiri | `403 Forbidden` (hanya `VERIFIER`/`ADMIN`) | `403 Forbidden` | **PASS** |
| **SEC-10** | `VERIFIER` mengubah `status: "Verified"` (200), lalu mencoba `DELETE` dokumen (403) | `PATCH` -> `200 OK`, `DELETE` -> `403 Forbidden` | `PATCH` -> `200`, `DELETE` -> `403` | **PASS** |
| **SEC-11** | `ADMIN` menghapus dokumen melalui `DELETE /api/v1/documents/[id]` | `204 No Content` | `204 No Content` | **PASS** |

---

## 5. Keterbatasan Implementasi dan Risiko Residual (Untuk Final Project)

1. **Pencabutan Sesi Server-Side (*Token Revocation*)**: Token sesi saat ini bersifat *stateless* (ditandatangani HMAC dengan TTL 24 jam). Jika akun dikompromikan sebelum 24 jam, token lama tetap valid hingga kadaluwarsa. Pada Final Project, tabel `Session` di PostgreSQL dapat ditambahkan untuk mendukung *instant revocation* dan manajemen perangkat aktif.
2. **Rate Limiting pada Endpoint Autentikasi**: Endpoint `/api/v1/auth/login` dan `/api/v1/auth/register` belum dilengkapi *rate limiting* berbasis IP/akun. Pada Final Project, perlu ditambahkan pembatasan laju permintaan untuk memitigasi serangan *credential stuffing* dan *brute-force*.
3. **Skema `coffee_export_db` Lama**: Lingkungan lokal yang memiliki data legacy sebelum migrasi `User` perlu diselaraskan dengan migrasi Prisma penuh sebelum *deployment* produksi.


## Matriks Akses Modul 10 (Better Auth & Otorisasi Berlapis)

| Resource : Aksi | Tamu (Unauthenticated) | PENGGUNA | ADMIN |
|---|---|---|---|
| `item:buat` | Ditolak (401) | Diizinkan | Diizinkan |
| `item:kelola-semua` | Ditolak (401) | Ditolak (403 / 404 pada objek orang lain) | Diizinkan |
| `pengguna:lihat` | Ditolak (401) | Ditolak (403) | Diizinkan |
| `pengguna:ubah-peran` | Ditolak (401) | Ditolak (403) | Diizinkan |


---

## 6. Tindak Lanjut Audit Dependensi (Modul 12)

Audit dependensi produksi dijalankan dengan `npm audit --omit=dev --audit-level=high` (bukti tersimpan di `docs/bukti/audit-modul-12.txt`).

- **Diperbaiki (`npm audit fix`, tanpa `--force`)**:
  - `cross-spawn` (`critical`, GHSA-ghv9-86vm-4v8m / GHSA-m6qr-m48x-3xhh / GHSA-w3gc-668g-rf8f) berhasil diperbarui ke versi aman.
- **Temuan Residual (`high`, kode keluar audit `1`) dan Mitigasinya**:
  1. **`effect <=3.22.0` (`high`, GHSA-7589-6fvf-x4pw)** via `@prisma/config` → `prisma`: ReDoS pada regex `Schema.TemplateLiteral`. Tidak diperbaiki otomatis karena `npm audit fix --force` akan menurunkan versi `prisma` dari `7.10.1` ke `6.19.3` (*breaking downgrade* yang tidak kompatibel dengan `prisma.config.ts` dan `@prisma/adapter-pg` v7). **Mitigasi**: `effect` hanya dipakai oleh CLI konfigurasi Prisma saat build/migrasi dan tidak pernah menerima input dari pengguna akhir saat runtime; pembaruan akan dipantau melalui `.github/dependabot.yml` hingga rilis patch Prisma 7 tersedia.
  2. **`mysql2 <=3.24.6` (`high`, GHSA-f763-mv98-7rv9)** via `prisma`: SQL injection pada mode MySQL `NO_BACKSLASH_ESCAPES`. Tidak diperbaiki via `--force` karena juga memaksa downgrade ke `prisma@6.19.3`. **Mitigasi**: Produk ini berjalan eksklusif di atas **PostgreSQL** (`@prisma/adapter-pg` + `pg`) dan tidak menggunakan driver maupun server MySQL sama sekali, sehingga permukaan serangan tidak dapat dieksploitasi pada aplikasi ini.
