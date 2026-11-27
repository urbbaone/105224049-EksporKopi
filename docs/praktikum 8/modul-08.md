# Dokumen Teknis Modul 8 — RESTful API dengan Route Handlers

**Nama/NIM :** Bagas Efriliyanto Setiawan / 105224049  
**Repositori :** https://github.com/urbbaone/105224049-EksporKopi  
**Lingkungan :** Next.js 16.4.0 (App Router, Turbopack), Prisma ORM 7.10.1 (`@prisma/adapter-pg`), PostgreSQL, Zod 4.6.6  

---

## 1. Daftar Endpoint

Resource utama pada aplikasi **Nusantara Coffee Export** adalah **`Document`** (tabel `documents`, model Prisma `Document` pada `prisma/schema.prisma`).  
*(Catatan: Berkas `docs/kebutuhan.md` tidak tersedia di repositori; pemetaan kebutuhan mengacu pada fitur manajemen dokumen ekspor kopi yang ada pada halaman `/documents` dan `/upload`.)*

| No | Metode | Path (di bawah `/api/v1`) | Kebutuhan yang Dilayani | Kode Status yang Mungkin |
|---:|---|---|---|---|
| 1 | `GET` | `/api/v1/documents` | Menampilkan daftar dokumen ekspor kopi dengan paginasi, pencarian, filter (`status`, `type`, `grade`, `origin`), dan pengurutan | `200`, `400`, `500` |
| 2 | `POST` | `/api/v1/documents` | Menambahkan dokumen ekspor kopi baru ke repositori dengan validasi ketat dan header `Location` | `201`, `400`, `422`, `500` |
| 3 | `GET` | `/api/v1/documents/{id}` | Mengambil detail satu dokumen ekspor berdasarkan `id` | `200`, `400`, `404`, `500` |
| 4 | `PATCH` | `/api/v1/documents/{id}` | Memperbarui sebagian field dokumen (mis. `status`, `notes`, `title`, dll.) secara parsial | `200`, `400`, `404`, `422`, `500` |
| 5 | `DELETE` | `/api/v1/documents/{id}` | Menghapus dokumen ekspor berdasarkan `id` tanpa mengembalikan body (`204`) | `204`, `400`, `404`, `409`, `500` |
| 6 | `GET` | `/api/v1/documents/{id}/related` | Mengambil dokumen lain di DB dan varietas kopi yang berelasi berdasarkan kesamaan `origin` | `200`, `400`, `404`, `500` |

> Metode `PUT` pada `/api/v1/documents/{id}` sengaja tidak diekspor sehingga Next.js otomatis mengembalikan `405 Method Not Allowed`.

---

## 2. Implementasi Route Handler dan Validasi

### a. Struktur Folder `app/api/v1` dan Helper `src/lib/api/problem.ts`

```text
app/api/v1/
└── documents/
    ├── route.ts                  # GET (koleksi + transaksi count) & POST (201 + Location)
    └── [id]/
        ├── route.ts              # GET (detail), PATCH (parsial), DELETE (204 / 404 / 409)
        └── related/
            └── route.ts          # GET resource berelasi berdasarkan origin

src/lib/api/
├── document-schema.ts            # Skema Zod untuk body, path param, dan query param
└── problem.ts                    # Helper RFC 9457 Problem Details (application/problem+json)
```

Fungsi utama di [`src/lib/api/problem.ts`](../../src/lib/api/problem.ts):
- `problemResponse(problem)`: Mengembalikan `NextResponse` dengan header `Content-Type: application/problem+json`.
- `parseJsonBody(request)` & `invalidJsonProblem(...)`: Membaca body mentah dengan aman; menolak body kosong, sintaks JSON rusak, atau JSON non-objek dengan status **400 Bad Request**.
- `validationProblem(error, instance, detail)`: Mengonversi `ZodError` menjadi status **422 Unprocessable Content** beserta daftar `errors` (`{ field, message }`).
- `readDocumentId(params, instance)`: Menunggu `params: Promise<{ id: string }>` (`await params`) dan memvalidasinya dengan `documentIdParamSchema` (**400 Bad Request** jika format `id` tidak valid).

### b. Skema Zod yang Dipakai (`src/lib/api/document-schema.ts`)

Skema di [`src/lib/api/document-schema.ts`](../../src/lib/api/document-schema.ts) menggunakan kembali enum `jenisDocEnum` dan `gradeEnum` dari [`lib/schema.ts`](../../lib/schema.ts) agar konsisten dengan formulir UI tanpa merusak form yang ada:
- **Body `POST` (`createDocumentV1Schema`)**: `title` (string 5–120), `type` (`jenisDocEnum`), `status` (`Pending | Verified | Rejected`, opsional), `origin` (string 3–80), `grade` (`gradeEnum`), `uploader` (string 2–60), `notes` (maks. 300, opsional/nullable), `sizeKB` (integer $\ge 0$, opsional).
- **Body `PATCH` (`patchDocumentV1Schema`)**: `createDocumentV1Schema.partial()` dengan `.refine(...)` yang mewajibkan minimal satu field bernilai non-`undefined` (menolak `{}`).
- **Parameter Path (`documentIdParamSchema`)**: `id` berupa string non-kosong (1–100 karakter, pola `^[a-zA-Z0-9_-]+$`), sesuai tipe aktual `String @id @default(cuid())` pada `prisma/schema.prisma`.
- **Parameter Kueri (`documentQueryV1Schema`)**: `page` (integer $\ge 1$, default `1`), `limit` (integer `1..50`, default `10`), `status`, `type`, `grade`, `origin`, `q`, `sortBy` (`createdAt | updatedAt | title | status | sizeKB`), dan `sortOrder` (`asc | desc`).

### c. Aturan Pemetaan Hasil ke Kode Status
- **`400 Bad Request`**: Sintaks JSON rusak/kosong/non-objek (`parseJsonBody`), parameter kueri tidak valid (`documentQueryV1Schema`), atau format `id` pada path tidak valid (`readDocumentId`).
- **`404 Not Found`**: `db.document.findUnique` menghasilkan `null`, atau Prisma melempar kode `P2025` pada `update` / `delete`.
- **`409 Conflict`**: Prisma melempar kode `P2003` (*foreign key constraint*) saat `DELETE`.
- **`422 Unprocessable Content`**: JSON valid secara sintaksis, tetapi gagal validasi aturan field Zod (termasuk body `{}` pada `PATCH`).

---

## 3. Format Galat Problem Details (RFC 9457)

Seluruh respons galat menggunakan header `Content-Type: application/problem+json`.

### Contoh 400 Bad Request (JSON Rusak)
```http
HTTP/1.1 400 Bad Request
Content-Type: application/problem+json

{
  "type": "https://api.nusantara-coffee.local/problems/invalid-json",
  "title": "Bad Request",
  "status": 400,
  "detail": "Body permintaan bukan JSON yang valid atau struktur objek JSON rusak.",
  "instance": "/api/v1/documents"
}
```

### Contoh 404 Not Found (Dokumen Tidak Ditemukan / `P2025`)
```http
HTTP/1.1 404 Not Found
Content-Type: application/problem+json

{
  "type": "https://api.nusantara-coffee.local/problems/not-found",
  "title": "Not Found",
  "status": 404,
  "detail": "Dokumen dengan ID 'clxxxxxxxxxxxxxxxxxxxxxxxx' tidak ditemukan.",
  "instance": "/api/v1/documents/clxxxxxxxxxxxxxxxxxxxxxxxx"
}
```

### Contoh 409 Conflict (Konflik Relasi Foreign Key / `P2003`)
```http
HTTP/1.1 409 Conflict
Content-Type: application/problem+json

{
  "type": "https://api.nusantara-coffee.local/problems/conflict",
  "title": "Conflict",
  "status": 409,
  "detail": "Dokumen dengan ID 'clxxxxxxxxxxxxxxxxxxxxxxxx' tidak dapat dihapus karena masih direferensikan oleh data lain.",
  "instance": "/api/v1/documents/clxxxxxxxxxxxxxxxxxxxxxxxx"
}
```

### Contoh 422 Unprocessable Content (Validasi Zod Gagal)
```http
HTTP/1.1 422 Unprocessable Content
Content-Type: application/problem+json

{
  "type": "https://api.nusantara-coffee.local/problems/validation-error",
  "title": "Unprocessable Content",
  "status": 422,
  "detail": "Data permintaan tidak valid. Periksa kembali field yang dikirim.",
  "instance": "/api/v1/documents",
  "errors": [
    {
      "field": "title",
      "message": "Judul minimal 5 karakter"
    },
    {
      "field": "type",
      "message": "Pilih jenis dokumen yang valid"
    }
  ]
}
```

---

## 4. Spesifikasi OpenAPI

- **Berkas Spesifikasi**: [`docs/api/openapi.yaml`](../api/openapi.yaml) (OpenAPI `3.1.0`) dan konfigurasi lint [`redocly.yaml`](../../redocly.yaml).
- **Keluaran `npx -y @redocly/cli lint docs/api/openapi.yaml`**:
```text
validating docs\api\openapi.yaml...
docs\api\openapi.yaml: validated in 79ms

Woohoo! Your API description is valid. 🎉
```
- **Selisih yang Ditemukan & Perbaikan**:
  1. Peringatan `info-license` & `info-license-strict` pada lint awal → diperbaiki dengan menambahkan `license: { name: MIT, identifier: MIT }` pada blok `info`.
  2. Peringatan `no-server-example.com` karena server lokal menggunakan `http://localhost:3000/api/v1` → dinonaktifkan secara eksplisit pada `redocly.yaml` (`no-server-example.com: off`).
  3. Field `notes` yang bersifat nullable pada OpenAPI 3.1.0 ditulis menggunakan `type: [string, "null"]` (bukan `nullable: true` gaya OpenAPI 3.0).

---

## 5. Hasil Pengujian Manual

Daftar lengkap perintah `curl` dan skenario Bruno/Thunder Client terdokumentasi di [`docs/api/manual-tests.md`](../api/manual-tests.md).

### a. Tabel Uji Manual (`curl`)

| No | Permintaan | Status Harapan | Status Aktual | Lulus/Gagal |
|---:|---|---|---:|---|
| 1 | `GET /api/v1/documents` | `200 OK` | *(belum diuji — DB `P2022`)* | — |
| 2 | `GET /api/v1/documents?page=1&limit=5&status=Pending&grade=Grade%201&q=Gayo` | `200 OK` | *(belum diuji — DB `P2022`)* | — |
| 3 | `GET /api/v1/documents?limit=100` | `400 Bad Request` | *(belum terverifikasi tuntas)* | — |
| 4 | `POST /api/v1/documents` (payload valid) | `201 Created` + `Location` | *(gagal `500` akibat `P2022` di DB lokal)* | — |
| 5 | `POST /api/v1/documents` (JSON rusak `{bad`) | `400 Bad Request` | `400` (`application/problem+json`) | **Lulus** |
| 6 | `POST /api/v1/documents` (isi tidak valid `{"title":"Abc"}`) | `422 Unprocessable Content` | `422` (`application/problem+json`) | **Lulus** |
| 7 | `GET /api/v1/documents/<DOC_ID>` | `200 OK` | *(belum diuji — DB `P2022`)* | — |
| 8 | `GET /api/v1/documents/bad!id` | `400 Bad Request` | `400` (`application/problem+json`) | **Lulus** |
| 9 | `GET /api/v1/documents/clxxxxxxxxxxxxxxxxxxxxxxxx` | `404 Not Found` | *(belum diuji — DB `P2022`)* | — |
| 10 | `GET /api/v1/documents/<DOC_ID>/related` | `200 OK` | *(belum diuji — DB `P2022`)* | — |
| 11 | `PATCH /api/v1/documents/<DOC_ID>` (parsial valid) | `200 OK` | *(belum diuji — DB `P2022`)* | — |
| 12 | `PATCH /api/v1/documents/doc123` (body kosong `{}`) | `422 Unprocessable Content` | `422` (`application/problem+json`) | **Lulus** |
| 13 | `PATCH /api/v1/documents/clxxxxxxxxxxxxxxxxxxxxxxxx` | `404 Not Found` | *(belum diuji — DB `P2022`)* | — |
| 14 | `PUT /api/v1/documents/doc123` | `405 Method Not Allowed` | `405` | **Lulus** |
| 15 | `DELETE /api/v1/documents/<DOC_ID>` | `204 No Content` | *(belum diuji — DB `P2022`)* | — |

- **Persentase Kasus Lulus Saat Ini**: **5 / 15 (33,3%)** terverifikasi langsung pada kasus validasi non-DB. Sepuluh kasus yang memerlukan query/mutasi PostgreSQL belum dapat lulus sebelum skema DB lokal disinkronisasi (`npx prisma db push` dengan izin) untuk mencapai target $\ge 90\%$.

### b. Bukti Keluaran Pengujian & Pemeriksaan Statis

Keluaran uji HTTP PowerShell (`Invoke-WebRequest`) terhadap server lokal:
```text
B. POST broken JSON: 400 (application/problem+json)
C. POST invalid body: 422 (application/problem+json)
D. PATCH empty body: 422 (application/problem+json)
E. PUT not allowed: 405
F. GET invalid ID: 400 (application/problem+json)
```

Keluaran pemeriksaan tipe dan lint:
- `npx tsc --noEmit` → exit code `0` (0 error)
- `npm run lint` → exit code `0` (0 error, 0 warning)
- `npx -y @redocly/cli lint docs/api/openapi.yaml` → `docs\api\openapi.yaml: validated in 79ms — Woohoo! Your API description is valid.`

---

## 6. Keputusan Teknis dan Kendala

1. **Pemilihan `400` vs `422` (RFC 9110 & RFC 9457)**:
   - `400 Bad Request` digunakan ketika *bentuk/sintaks* permintaan rusak sebelum dapat diproses (body JSON rusak, parameter kueri di luar format, atau format `id` pada path tidak valid).
   - `422 Unprocessable Content` digunakan ketika JSON sudah valid secara sintaksis, tetapi *isi/semantik* melanggar aturan domain Zod (mis. judul $< 5$ karakter, enum tidak dikenal, atau body `{}` pada `PATCH`).
2. **Penanganan `409 Conflict` pada `DELETE` dan Relasi**:
   - Karena `prisma/schema.prisma` pada repositori hanya memiliki satu model (`Document`) tanpa foreign key dan aturan `onDelete`, tidak ada relasi tabel anak di database saat ini.
   - Meski demikian, handler `DELETE` tetap menangkap kode error Prisma `P2003` (*foreign key constraint*) dan memetakannya ke `409 Conflict` secara defensif.
   - Untuk endpoint ke-6 (`GET /api/v1/documents/[id]/related`), relasi dikorelasikan berdasarkan kesamaan `origin` ke dokumen lain di DB dan data `mockCoffees` di `src/lib/mockData.ts` tanpa mengubah `prisma/schema.prisma`.
3. **Batas Maksimum Paginasi (`limit <= 50`)**:
   - Diterapkan pada `documentQueryV1Schema` (`max(50)`) agar permintaan klien tidak memicu pembacaan ribuan baris sekaligus yang membebani PostgreSQL dan memori server.
4. **Struktur Path `/api/v1/documents`**:
   - Diletakkan di bawah `app/api/v1/` agar terpisah dari halaman UI dan tidak mengganggu endpoint lama `/api/documents` yang masih dipakai oleh halaman `/documents` dan `/upload`.
5. **Kendala yang Ditemukan**:
   - **Sinkronisasi DB Lokal (`P2022`)**: Tabel `documents` di PostgreSQL lokal belum memiliki kolom `origin` sehingga operasi `db.document.create` gagal dengan kode `P2022`. Sesuai aturan untuk tidak mengubah/memigrasi DB tanpa persetujuan, sinkronisasi `npx prisma db push` belum dijalankan.
   - **Cache `.next/types` & `prisma.config.ts`**: Sempat muncul 12 error `tsc` akibat cache rute lama di `.next/types/validator.ts` dan 1 error properti `migrate` usang pada `prisma.config.ts` (Prisma 7.10.1); keduanya telah diperbaiki hingga `npx tsc --noEmit` bersih.

---

## 7. Catatan Pemanfaatan AI

- **Alat yang digunakan**: Antigravity (asisten coding AI berbasis Gemini).
- **Perintah utama & bagian yang digunakan**:
  - Inspeksi read-only repositori untuk memetakan model `Document`, tipe ID `cuid`, dan dependensi.
  - Penyusunan skema Zod (`src/lib/api/document-schema.ts`), helper RFC 9457 (`src/lib/api/problem.ts`), dan 6 operasi Route Handler di `app/api/v1/documents/**`.
  - Penyusunan kontrak OpenAPI 3.1 (`docs/api/openapi.yaml`), `redocly.yaml`, daftar uji manual (`docs/api/manual-tests.md`), serta perbaikan error `tsc` dan `eslint`.
- **Cara memverifikasi**:
  - Menjalankan `npx tsc --noEmit` (memastikan 0 error tipe di seluruh proyek).
  - Menjalankan `npm run lint` (memastikan 0 error dan 0 warning ESLint).
  - Menjalankan `npx -y @redocly/cli lint docs/api/openapi.yaml` (memastikan spesifikasi OpenAPI 3.1.0 valid tanpa warning).
  - Mengirim permintaan HTTP langsung ke `http://localhost:3000/api/v1/documents` untuk memverifikasi respons `400`, `422`, dan `405`, serta mencatat secara jujur kendala `P2022` pada DB lokal.
