# AI_LOG.md — Nusantara Coffee Export Platform

> Log penggunaan AI dalam pengembangan proyek.

---

## sec-0.1 — Security Analysis & Threat Modeling (2026-10-12)

### Apa yang dikerjakan
1. **Asset Inventory** (`docs/security/asset-inventory.md`)  
   - Inventaris seluruh komponen (6 Processing Elements, 4 Data Stores, 7 Data Assets, 7 Data Flows, 4 External Entities)
   - Penandaan aset yang dilindungi kriptografi (saat ini: tidak ada)
   - Pemetaan teknologi per komponen

2. **Data Flow Diagram** (`docs/security/dfd.md`)  
   - DFD Level 1 dengan diagram Mermaid
   - 6 Processing Elements (PE-01 s.d. PE-06), 4 Data Stores (DS-01 s.d. DS-04)
   - 3 Trust Boundaries: TB1 (Jaringan Eksternal), TB2 (Server Aplikasi), TB3 (Browser Client)
   - 7 Data Flows (DF-01 s.d. DF-07) dengan anotasi kriptografi

3. **Threat Model STRIDE** (`docs/security/threat-model.md`)  
   - 12 ancaman spesifik (melebihi minimum 10)
   - Distribusi: 2 Spoofing, 3 Tampering, 2 Repudiation, 3 Info Disclosure, 1 DoS, 1 EoP
   - Setiap ancaman menunjuk elemen DFD dan aset terdampak

4. **Risk Register** (`docs/security/risk-register.md`)  
   - Penilaian kemungkinan × dampak untuk 12 ancaman
   - 5 risiko prioritas dipilih (skor 20, 20, 20, 12, 12)
   - Rencana kontrol per risiko, dipetakan ke Tugas 2 (M2) dan Tugas 3 (M3)
   - Matriks risiko visual

### Prompt yang digunakan
- "Perbarui asset-inventory.md dan dfd.md, gambar DFD dengan ID elemen dan trust boundary, tulis 10+ threat STRIDE di threat-model.md, nilai kemungkinan dan dampak, pilih 5 risiko prioritas di risk-register.md, tulis rencana kontrol, beri penanda sec-0.1"

### AI yang digunakan
- Google Antigravity (Claude-based agent) — pair programming untuk analisis keamanan

### Kontribusi manusia vs AI
- **Manusia**: Menentukan requirement tugas, memilih scope analisis, review hasil
- **AI**: Membaca source code, mengidentifikasi komponen dan aliran data, menyusun dokumen STRIDE, menilai risiko berdasarkan kondisi produk, menulis rencana kontrol

### Validasi
- Setiap threat merujuk elemen DFD spesifik (bukan generik)
- Alasan kemungkinan dan dampak berdasarkan kondisi aktual produk (mock data di JS bundle, no auth, HTTP dev mode, shared GitHub repo)
- Rencana kontrol dipetakan ke milestone yang sesuai (M2 untuk backend/auth, M3 untuk kriptografi)

---

## Tugas 3 (Tag v0.3) — Integrasi Kriptografi Kunci Publik dan Manajemen Kunci (2026-12-09)

### Alat & Tujuan
- **Alat**: Google Antigravity (asisten pengkodean AI).
- **Tujuan**: Mengintegrasikan mekanisme kunci publik (tanda tangan digital Ed25519) ke alur utama verifikasi dokumen ekspor (Bagian A) serta membangun fitur manajemen kunci (pembangkitan, penyimpanan terbungkus, rotasi, pencabutan) dan enkripsi hibrida paket ekspor rahasia X25519 + HKDF-SHA256 + AES-256-GCM (Bagian B).

### Ringkasan Perintah
- Merancang dan mengimplementasikan integrasi Ed25519 pada alur verifikasi dokumen (`PATCH /api/v1/documents/[id]` & `GET /api/v1/documents/[id]/verify`), modul manajemen kunci `CryptoKey` dengan *key-wrapping* AES-256-GCM, enkripsi hibrida X25519+HKDF+AES-GCM, dokumen `KEPUTUSAN.md`, dokumentasi alur data & tabel peran kunci, serta unit/integration tests pada Vitest.

### Bagian yang Dipakai atau Diubah
- **Skema DB**: `prisma/schema.prisma` (menambahkan model `CryptoKey` dan field tanda tangan pada `Document`).
- **Modul Kriptografi**: `src/lib/crypto/key-manager.ts`, `src/lib/crypto/signature.ts`, `src/lib/crypto/hybrid.ts`.
- **API Routes**: `app/api/v1/documents/[id]/route.ts`, `app/api/v1/documents/[id]/verify/route.ts`, `app/api/v1/keys/route.ts`, `app/api/v1/keys/[keyId]/rotate/route.ts`, `app/api/v1/keys/[keyId]/revoke/route.ts`, `app/api/v1/packages/seal/route.ts`, `app/api/v1/packages/unseal/route.ts`, dan `src/lib/api/crypto-schema.ts`.
- **Dokumentasi**: `KEPUTUSAN.md`, `docs/kriptografi/tugas-3.md`, `AI_LOG.md`.
- **Pengujian**: `tests/crypto/signature-flow.test.ts` (7 skenario) dan `tests/crypto/key-management-hybrid.test.ts` (6 skenario).

### Cara Memeriksa
- Menjalankan seluruh suite pengujian (`npm run test:run`) dan memastikan seluruh skenario positif maupun negatif pada Bagian A dan Bagian B lulus.
- Menjalankan `npm run lint` dan `npx next typegen` / `tsc --noEmit` untuk memverifikasi keamanan tipe TypeScript.
- Menjalankan pemindai rahasia (`security/check-secrets.ps1`) untuk memastikan tidak ada kunci privat, token, atau secret plaintext di repository.

