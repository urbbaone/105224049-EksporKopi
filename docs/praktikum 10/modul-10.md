# Laporan Praktikum Modul 10 — Autentikasi dan Otorisasi

## Identitas

- **Nama / NIM**: Bagas (105224049)
- **Repositori**: `https://github.com/urbbaone/105224049-EksporKopi`
- **Branch**: `praktikum/modul-10`
- **Versi `better-auth`**: `better-auth@1.7.30` (Next.js 16 + Prisma 7)

---

## Bagian 1 — Rancangan Autentikasi

1. **Metode Masuk**: Email & kata sandi (`emailAndPassword: { enabled: true }`) yang dikonfigurasi pada `lib/auth.ts` menggunakan `prismaAdapter(prisma, { provider: "postgresql" })`.
2. **Sesi & Cookie**: Sesi disimpan di basis data PostgreSQL (tabel `Session`) dengan masa berlaku default 7 hari dan dikirim melalui cookie `better-auth.session_token` bertipe `httpOnly`.
3. **Hashing Kata Sandi**: Menggunakan algoritma `scrypt` bawaan Better Auth dengan batas panjang kata sandi `minPasswordLength: 8` dan `maxPasswordLength: 128`.
4. **Pembuatan Akun ADMIN**: Dilakukan melalui skrip CLI `prisma/jadikan-admin.ts` (`npx tsx prisma/jadikan-admin.ts <email>`) yang memperbarui kolom `role` menjadi `"ADMIN"` langsung di database, bukan melalui endpoint publik.
5. **Proteksi Kolom `role`**: Pada `user.additionalFields.role`, ditetapkan `type: ["PENGGUNA", "ADMIN"]`, `defaultValue: "PENGGUNA"`, `required: false`, dan `input: false` sehingga payload pendaftaran tidak dapat menyuntikkan peran secara sepihak.

---

## Bagian 2 — Matriks Akses

| Resource : Aksi | Tamu (Unauthenticated) | PENGGUNA | ADMIN |
|---|---|---|---|
| `item:buat` | Ditolak (401) | Diizinkan | Diizinkan |
| `item:kelola-semua` | Ditolak (401) | Ditolak (403 / 404 pada objek orang lain) | Diizinkan |
| `pengguna:lihat` | Ditolak (401) | Ditolak (403) | Diizinkan |
| `pengguna:ubah-peran` | Ditolak (401) | Ditolak (403) | Diizinkan |

- **Aturan Kepemilikan (`pemilikId`)**: `cakupanItem(p)` mengembalikan `{}` jika `boleh(p, "item:kelola-semua")` bernilai `true` (ADMIN), atau `{ pemilikId: p.id }` untuk `PENGGUNA`.
- **Kode Status Penolakan**:
  - `401 Unauthorized`: Sesi tidak ada atau tidak valid.
  - `403 Forbidden`: Sesi valid, tetapi peran tidak memiliki izin pada resource.
  - `404 Not Found`: Sesi valid, tetapi objek tidak ditemukan atau bukan milik pengguna (mencegah *IDOR* dan enumerasi ID).

---

## Bagian 3 — Penegakan di Server

| Lokasi | Jenis | Pemeriksaan Sesi | Pemeriksaan Izin / Kepemilikan |
|---|---|---|---|
| `app/dasbor/page.tsx` | Server Component | `sesiWajib()` (`redirect("/masuk")`) | `daftarItemMilik(pengguna)` |
| `app/dasbor/actions.ts` (`buatItem`) | Server Action | `ambilSesi()` | `boleh(p, "item:buat")`, `pemilikId: p.id` |
| `app/dasbor/actions.ts` (`hapusItem`) | Server Action | `ambilSesi()` | `hapusItemMilik(p, id)` (`cakupanItem(p)`) |
| `app/api/v1/items/[id]/route.ts` (`DELETE`) | Route Handler | `ambilSesi()` -> 401 | `hapusItemMilik(p, id)` -> 404 / 204 |
| `app/api/v1/pengguna/route.ts` (`GET`) | Route Handler | `ambilSesi()` -> 401 | `boleh(p, "pengguna:lihat")` -> 403 / 200 |

- **Peran Optimistik `proxy.ts`**: `proxy.ts` di akar proyek memeriksa keberadaan cookie sesi menggunakan `getSessionCookie(request)` hanya pada matcher `["/dasbor/:path*", "/admin/:path*"]`. Pemeriksaan ini bersifat optimistik untuk UX pengalihan cepat ke `/masuk`; validasi sesi sesungguhnya tetap ditegakkan di server (`lib/dal.ts`), sehingga cookie palsu tetap ditolak oleh DAL/API.

---

## Bagian 4 — Bukti Uji Akses Tidak Sah

### Tabel Skenario Uji

| Skenario | Endpoint / Action | Kondisi Sesi | Hasil yang Diharapkan |
|---|---|---|---|
| Akses tanpa sesi | `DELETE /api/v1/items/[id]` | `null` | `401 Unauthorized` |
| IDOR pengguna lain | `DELETE /api/v1/items/[id]` | `PENGGUNA B` (item milik `A`) | `404 Not Found` |
| Hapus oleh pemilik | `DELETE /api/v1/items/[id]` | `PENGGUNA A` | `204 No Content` |
| Hapus oleh admin | `DELETE /api/v1/items/[id]` | `ADMIN` | `204 No Content` |
| Daftar pengguna tanpa sesi | `GET /api/v1/pengguna` | `null` | `401 Unauthorized` |
| Daftar pengguna oleh user | `GET /api/v1/pengguna` | `PENGGUNA A` | `403 Forbidden` |
| Daftar pengguna oleh admin | `GET /api/v1/pengguna` | `ADMIN` | `200 OK` |
| Server Action tanpa sesi | `hapusItem` | `null` | Pesan error autentikasi, baris tetap 1 |
| Server Action IDOR | `hapusItem` | `PENGGUNA B` | `"Item tidak ditemukan."`, baris tetap 1 |
| Server Action pemilik | `hapusItem` | `PENGGUNA A` | Sukses (`null`), baris menjadi 0 |

### Status Pengujian Terakhir

- **Vitest Modul 9** (`npx vitest run` sebelum perubahan skema): 10 file uji, 63 test passed.
- **ESLint** (`npm run lint`): lulus (exit code 0).
- **Vitest Modul 10** (`tests/api/aksesitem.test.ts` & `tests/aksi/hapus-item.test.ts`) serta **uji `curl` end-to-end**: belum dapat diselesaikan karena migrasi database `authdan-pemilik` memerlukan `npx prisma migrate reset --force` akibat *drift* pada database lokal `coffee_export_db` (menunggu persetujuan eksplisit).

---

## Bagian 5 — Keputusan Teknis

1. **Pemilihan Better Auth 1.x dibanding Auth.js v5**: Better Auth 1.x menyediakan dukungan TypeScript *end-to-end* yang lebih konsisten, konfigurasi `additionalFields` dengan `input: false` bawaan untuk mencegah *mass assignment* peran, serta integrasi langsung dengan Prisma 7 dan Next.js 16 (`nextCookies()`).
2. **Pemilihan Status `404` dibanding `403` untuk Akses Objek Milik Pengguna Lain**: Mengembalikan `404 Not Found` saat pengguna `B` mencoba mengakses atau menghapus item milik `A` mencegah penyerang mengetahui apakah sebuah ID benar-benar ada di basis data (*ID enumeration*).

---

## Bagian 6 — Kendala dan Penyelesaian

1. **`server-only` pada CLI `auth generate`**: `npx auth@latest generate` gagal saat `src/lib/db.ts` mengimpor `server-only`. Diselesaikan dengan mengomentari sementara `import "server-only";` saat generate, lalu mengembalikannya setelah skema selesai dibuat.
2. **Drift Migrasi Prisma**: `coffee_export_db` memiliki riwayat migrasi lama yang tidak ada di `prisma/migrations` lokal, sehingga `prisma migrate dev` meminta `prisma migrate reset --force` dengan persetujuan eksplisit.

---

## Bagian 7 — Catatan Pemanfaatan AI

- AI digunakan untuk membantu penyusunan konfigurasi `lib/auth.ts`, `lib/otorisasi.ts`, `lib/dal.ts`, `proxy.ts`, Server Actions, Route Handlers, skrip `prisma/jadikan-admin.ts`, serta rangkaian pengujian Vitest (`tests/datauji.ts`, `tests/api/aksesitem.test.ts`, `tests/aksi/hapus-item.test.ts`).
- Verifikasi dilakukan dengan memeriksa tipe TypeScript (`npx tsc --noEmit`), linting (`npm run lint`), dan menjalankan pengujian Vitest (`npx vitest run`).
