# ☕ Nusantara Coffee Export — Secure Document Platform

> **Praktikum & Mata Kuliah Pengembangan Aplikasi Web (PAW)**
> Milestone 3 (`v0.3`) — RESTful API, Integrasi Layanan Eksternal, Autentikasi, Otorisasi, dan Keamanan Web

---

## 📌 Deskripsi Produk

**Nusantara Coffee Export** adalah platform web untuk manajemen dokumen ekspor kopi premium Indonesia. Platform ini dirancang untuk membantu eksportir kopi dalam:

- Mengelola dokumen legalitas ekspor (sertifikat, invoice, phytosanitary, dll.)
- Memantau status verifikasi dokumen secara real-time
- Menelusuri varietas kopi dan stok yang siap diekspor

### Permasalahan yang Diselesaikan
Proses ekspor kopi Indonesia melibatkan banyak dokumen lintas instansi. Platform ini menyederhanakan pengelolaan dokumen tersebut sekaligus mempersiapkan fondasi untuk **enkripsi dan keamanan data** di milestone berikutnya.

### Sasaran Pengguna
- Eksportir kopi skala menengah–besar
- Tim QC dan compliance di perusahaan ekspor
- Buyer internasional yang membutuhkan verifikasi dokumen

---

## ✨ Fitur Utama (Milestone 1)

| Halaman | Fitur |
|---|---|
| **Home** | Landing page: hero, quality process, coffee catalog, grading table |
| **Dashboard** | Statistik ringkasan, dokumen terbaru, daftar lot kopi aktif, quick actions |
| **Documents** | Daftar dokumen dengan filter status & tipe, detail modal, badge status |
| **Upload** | Form upload dengan validasi client-side (Zod + React Hook Form) |

### Komponen Reusable (`/src/components/`)
- `Button.tsx` — Tombol multi-varian (primary, secondary, danger, ghost) + loading state
- `Input.tsx` — Input field dengan label, hint, dan error message aksesibel
- `SelectField.tsx` — Dropdown dengan validasi dan error
- `Navbar.tsx` — Navigasi responsif dengan hamburger menu (mobile)
- `Card.tsx` + `StatCard` — Kartu tampilan data
- `Badge.tsx` — Badge status berwarna (Verified, Pending, Rejected)
- `Alert.tsx` — Notifikasi dismissible (success, error, warning, info)
- `Modal.tsx` — Dialog modal aksesibel dengan keyboard trap & Escape key

---

## 🛠️ Teknologi

| Layer | Teknologi |
|---|---|
| Framework | Next.js 16 (App Router) |
| Language | TypeScript |
| Styling | Tailwind CSS v4 |
| Form & Validasi | React Hook Form + Zod |
| Autentikasi & Otorisasi | Better Auth (`better-auth@1.7.30`) |
| Font | Geist (Vercel) |

---

## 📁 Struktur Folder

```
my-app/
├── app/
│   ├── layout.tsx          # Root layout (Navbar + Footer)
│   ├── page.tsx            # Halaman Home / Landing
│   ├── dashboard/
│   │   └── page.tsx        # Halaman Dashboard
│   ├── documents/
│   │   └── page.tsx        # Halaman Daftar Dokumen
│   └── upload/
│       └── page.tsx        # Halaman Upload Form
├── src/
│   ├── components/         # Komponen reusable
│   │   ├── Alert.tsx
│   │   ├── Badge.tsx
│   │   ├── Button.tsx
│   │   ├── Card.tsx
│   │   ├── Input.tsx
│   │   ├── Modal.tsx
│   │   ├── Navbar.tsx
│   │   └── SelectField.tsx
│   └── lib/
│       └── mockData.ts     # Mock data (dokumen & varietas kopi)
├── docs/                   # Screenshot dan dokumentasi
├── public/                 # Aset statis
├── package.json
└── README.md
```

---

## 🚀 Cara Menjalankan Proyek

### Prasyarat
- Node.js ≥ 18
- npm ≥ 9

### Langkah Instalasi

```bash
# 1. Clone repository
git clone https://github.com/<username>/praktikum-paw.git
cd praktikum-paw/my-app

# 2. Install dependencies
npm install

# 3. Jalankan development server
npm run dev
```

Buka [http://localhost:3000](http://localhost:3000) di browser.

### Build Production

```bash
npm run build
npm start
```

---

## 🗺️ Roadmap Milestone

| Milestone | Cakupan |
|---|---|
| **M1 (`v0.1`)** | Front-End UI: React, TypeScript, Tailwind CSS v4, form validasi Zod |
| **M2 (`v0.2`)** | Database PostgreSQL + Prisma 7, Server Actions, CRUD Dokumen |
| **M3 (`v0.3`)** | RESTful API v1 (RFC 9457), Integrasi Open-Meteo (`WeatherWidget`), Autentikasi PBKDF2 + HMAC Session, RBAC (`EXPORTER`, `VERIFIER`, `ADMIN`), Kontrol Kepemilikan (IDOR), OpenAPI, & Uji Keamanan Vitest |

---

## 🔐 Autentikasi, RBAC, dan Integrasi Layanan (v0.3)

### Endpoint RESTful API v1
- `POST /api/v1/auth/register` — Registrasi akun eksportir baru (otomatis `role: EXPORTER`)
- `POST /api/v1/auth/login` — Login & penerbitan cookie sesi `HttpOnly` bertanda tangan HMAC-SHA256
- `POST /api/v1/auth/logout` — Penghapusan cookie sesi
- `GET /api/v1/auth/me` — Profil sesi aktif (`401` jika belum masuk)
- `GET /api/v1/documents` & `POST /api/v1/documents` — Koleksi dokumen terfilter `ownerId` untuk `EXPORTER`
- `GET /api/v1/documents/[id]`, `PATCH /api/v1/documents/[id]`, `DELETE /api/v1/documents/[id]` — Detail, pembaruan parsial, & penghapusan dengan pemeriksaan kepemilikan + peran (`VERIFIER`/`ADMIN` untuk ubah `status`)
- `GET /api/v1/cuaca` — Konsumsi layanan cuaca eksternal Open-Meteo (terintegrasi pada `WeatherWidget` di halaman Dashboard dengan indikator loading, error handling, dan retry)

Seluruh error API menggunakan standar **RFC 9457 Problem Details** (`application/problem+json`). Spesifikasi lengkap tersedia di [`docs/api/openapi.yaml`](./docs/api/openapi.yaml), dan dokumentasi keamanan serta pemetaan **OWASP Top 10:2025** tersedia di [`docs/keamanan.md`](./docs/keamanan.md).

### Konfigurasi Environment Variables
Salin `.env.example` menjadi `.env` (dan `.env.test` untuk pengujian) tanpa menyimpan kredensial nyata di repository:
```bash
DATABASE_URL="postgresql://user:password@localhost:5432/coffee_export_db"
SESSION_SECRET="minimal-32-karakter-rahasia-acak"
CUACA_API_URL="https://api.open-meteo.com/v1/forecast"
```

### Pengujian Otomatis (Vitest)
```bash
npm run db:test
npm run test:run
npm run lint
npm run build
```

---

## 📸 Bukti Pengerjaan

Lihat folder [`/docs/`](./docs/) untuk:
- Screenshot tampilan responsif (360 px, 768 px, 1280 px)
- Laporan Lighthouse Accessibility
- Bukti form validasi error message


