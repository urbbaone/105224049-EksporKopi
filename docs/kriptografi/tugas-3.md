# Tugas 3 — Integrasi Kriptografi Kunci Publik dan Manajemen Kunci

Dokumen teknis untuk **Bagian A** dan **Bagian B** pada **Nusantara Coffee Export Platform**.

---

## Bagian A — Integrasi Kunci Publik ke Alur Utama

### A1. Mekanisme & Alur Utama yang Diintegrasikan
- **Mekanisme Kunci Publik**: Tanda Tangan Digital **Ed25519** (`node:crypto`, RFC 8032) dengan digest integritas **SHA-256** atas payload JSON kanonik.
- **Alur Utama Aplikasi**: Alur Verifikasi Dokumen Ekspor (`PATCH /api/v1/documents/[id]` oleh peran `VERIFIER` atau `ADMIN` serta verifikasi keaslian via `GET /api/v1/documents/[id]/verify`).
- **Penunjuk Berkas Bagian A**:
  - Modul Tanda Tangan Digital: [signature.ts](file:///c:/Users/lenovo/Documents/BAGAS/PEMWEB/my-app-export/src/lib/crypto/signature.ts)
  - Integrasi Alur Utama (`PATCH`): [route.ts](file:///c:/Users/lenovo/Documents/BAGAS/PEMWEB/my-app-export/app/api/v1/documents/[id]/route.ts)
  - Endpoint Verifikasi (`GET`): [verify/route.ts](file:///c:/Users/lenovo/Documents/BAGAS/PEMWEB/my-app-export/app/api/v1/documents/[id]/verify/route.ts)
  - Skema Database: [schema.prisma](file:///c:/Users/lenovo/Documents/BAGAS/PEMWEB/my-app-export/prisma/schema.prisma)
  - Uji Alur Utama (7 skenario): [signature-flow.test.ts](file:///c:/Users/lenovo/Documents/BAGAS/PEMWEB/my-app-export/tests/crypto/signature-flow.test.ts)

### A2. Tabel Peran Kunci dan Alur Data

#### Tabel Peran Kunci

| Komponen / Kunci | Jenis & Algoritma | Pemegang Kunci Privat | Pemegang Kunci Publik | Fungsi dalam Alur Utama | Kebijakan Siklus Hidup |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Platform Signing Key** (`purpose: SIGNING`) | Asimetris **Ed25519** | Server Aplikasi (disimpan terbungkus AES-256-GCM di `crypto_keys.wrappedPrivateKey`, dibuka hanya di memori saat `PATCH` verifikasi) | Tersedia di `crypto_keys.publicKeyPem` & `/api/v1/keys` untuk verifikator, eksportir, dan auditor | Menandatangani canonical payload dokumen saat status diubah menjadi `Verified` / `Rejected` | Masa berlaku 90 hari; rotasi menghasilkan versi baru (`ROTATED` tetap sah untuk tanda tangan historis); `REVOKED` menolak seluruh verifikasi |
| **Key Wrapping Secret** (`KEY_WRAPPING_SECRET` / `DATA_ENCRYPTION_KEY`) | Simetris **AES-256-GCM** (256-bit) | Environment Server (`process.env`, tidak pernah di Git) | Tidak ada (simetris) | Membungkus dan membuka bungkus kunci privat Ed25519 & X25519 di PostgreSQL | Dikelola via environment/secret manager; rotasi berkala |

#### Alur Data Penandatanganan & Verifikasi

```mermaid
sequenceDiagram
    participant V as VERIFIER / ADMIN
    participant API as PATCH /api/v1/documents/[id]
    participant KM as KeyManager (Ed25519)
    participant DB as PostgreSQL (Document & CryptoKey)
    participant E as EXPORTER / Verifier Client
    participant VER as GET /api/v1/documents/[id]/verify

    V->>API: PATCH { status: "Verified" }
    API->>KM: Ambil kunci SIGNING ACTIVE & unwrap private key
    KM-->>API: Private Key Ed25519 (hanya di memori)
    API->>API: Canonicalize JSON + SHA-256 + Ed25519 sign()
    API->>DB: Simpan status, signature, signatureKeyId, payloadHash, verifiedBy, verifiedAt
    API-->>V: 200 OK (Dokumen terverifikasi & tertandatangani)

    E->>VER: GET /api/v1/documents/[id]/verify
    VER->>DB: Ambil Document & CryptoKey (publicKeyPem, status)
    alt Kunci REVOKED / Tidak ditemukan
        VER-->>E: { valid: false, reason: "KEY_REVOKED" } (Fail-Closed)
    else Rekonstruksi Canonical Payload + crypto.verify(Ed25519)
        VER-->>E: { valid: true/false, reason: "VALID" | "HASH_MISMATCH" | "SIGNATURE_MISMATCH" }
    end
```

### A3. Ringkasan Uji Alur Utama (`tests/crypto/signature-flow.test.ts`)
1. **Skenario 1 (Positif)**: Verifikasi dokumen oleh `VERIFIER` otomatis menandatangani payload Ed25519 dan `GET .../verify` mengembalikan `valid: true`.
2. **Skenario 2 (Positif)**: Tanda tangan historis tetap `VALID` setelah kunci penandatangan dirotasi (`ROTATED`).
3. **Skenario 3 (Negatif)**: Tampering field dokumen (`grade`) setelah penandatanganan ditolak (`HASH_MISMATCH`).
4. **Skenario 4 (Negatif)**: Manipulasi bit pada `signature` Base64 ditolak (`SIGNATURE_MISMATCH`).
5. **Skenario 5 (Negatif)**: Verifikasi dengan kunci publik Ed25519 yang salah ditolak (`SIGNATURE_MISMATCH`).
6. **Skenario 6 (Negatif)**: Kunci berstatus `REVOKED` ditolak secara *fail-closed* (`KEY_REVOKED`).
7. **Skenario 7 (Negatif)**: Dokumen `Pending` yang belum diverifikasi mengembalikan `UNSIGNED`.

---

## Bagian B — Fitur Kriptografi dan Pengelolaan Kunci

### B1. Rancangan Fitur Berbasis Kebutuhan Pengguna
1. **Manajemen Siklus Hidup Kunci (`KeyManager`)**:
   - **Pembangkitan**: Membuat pasangan kunci `Ed25519` (`SIGNING`) atau `X25519` (`KEY_EXCHANGE`) dengan `keyId` unik dan versi inkremental.
   - **Penyimpanan Aman**: Kunci privat PKCS8 PEM dibungkus **AES-256-GCM** sebelum disimpan di PostgreSQL; tidak pernah dikembalikan oleh API.
   - **Rotasi**: Menandai kunci lama `ROTATED` (`rotatedAt`) dan menerbitkan kunci `ACTIVE` versi berikutnya.
   - **Pencabutan**: Menandai kunci `REVOKED` (`revokedAt`, `revocationReason`) untuk memblokir penggunaan kunci secara instan.
2. **Enkripsi Hibrida Paket Ekspor Rahasia (`Sealed Export Package`)**:
   - Mengenkripsi catatan kontrak/ekspor sensitif untuk penerima tertentu menggunakan **X25519 ECDH (ephemeral) + HKDF-SHA256 + AES-256-GCM** dengan pengikatan konteks `aadContext`.

### B2. Penunjuk Berkas Bagian B
- Keputusan Desain & Perbandingan Alternatif: [KEPUTUSAN.md](file:///c:/Users/lenovo/Documents/BAGAS/PEMWEB/my-app-export/KEPUTUSAN.md)
- Manajemen Kunci: [key-manager.ts](file:///c:/Users/lenovo/Documents/BAGAS/PEMWEB/my-app-export/src/lib/crypto/key-manager.ts)
- Enkripsi Hibrida: [hybrid.ts](file:///c:/Users/lenovo/Documents/BAGAS/PEMWEB/my-app-export/src/lib/crypto/hybrid.ts)
- Validasi Zod: [crypto-schema.ts](file:///c:/Users/lenovo/Documents/BAGAS/PEMWEB/my-app-export/src/lib/api/crypto-schema.ts)
- API Manajemen Kunci: [keys/route.ts](file:///c:/Users/lenovo/Documents/BAGAS/PEMWEB/my-app-export/app/api/v1/keys/route.ts), [rotate/route.ts](file:///c:/Users/lenovo/Documents/BAGAS/PEMWEB/my-app-export/app/api/v1/keys/[keyId]/rotate/route.ts), [revoke/route.ts](file:///c:/Users/lenovo/Documents/BAGAS/PEMWEB/my-app-export/app/api/v1/keys/[keyId]/revoke/route.ts)
- API Paket Tersegel: [seal/route.ts](file:///c:/Users/lenovo/Documents/BAGAS/PEMWEB/my-app-export/app/api/v1/packages/seal/route.ts), [unseal/route.ts](file:///c:/Users/lenovo/Documents/BAGAS/PEMWEB/my-app-export/app/api/v1/packages/unseal/route.ts)
- Uji Fitur (6 skenario): [key-management-hybrid.test.ts](file:///c:/Users/lenovo/Documents/BAGAS/PEMWEB/my-app-export/tests/crypto/key-management-hybrid.test.ts)
