# KEPUTUSAN.md — Keputusan Desain Kriptografi Kunci Publik & Manajemen Kunci (Tugas 3)

Dokumen ini mencatat keputusan arsitektur kriptografi untuk **Nusantara Coffee Export Platform** (Bagian A & Bagian B, Tag `v0.3`). Seluruh mekanisme menggunakan algoritma standar melalui modul bawaan runtime resmi `node:crypto` (**tidak menciptakan algoritma baru**).

---

## 1. Keputusan 1 (Bagian A): Mekanisme Tanda Tangan Digital pada Alur Verifikasi Dokumen Ekspor

### Kebutuhan Produk
Saat `VERIFIER` atau `ADMIN` memverifikasi (`Verified`) atau menolak (`Rejected`) dokumen ekspor kopi (sertifikat fitosanitari, invoice, packing list), eksportir, pembeli, maupun auditor membutuhkan jaminan **keaslian (*authenticity*)**, **integritas (*integrity*)**, dan **anti-sangkal (*non-repudiation*)** bahwa dokumen tidak diubah setelah diverifikasi.

### Perbandingan Alternatif

| Kriteria | Alternatif 1: **Ed25519** (Dipilih) | Alternatif 2: **RSA-PSS (2048/3072-bit)** | Alternatif 3: **ECDSA (P-256)** |
| :--- | :--- | :--- | :--- |
| **Standar & Keamanan** | RFC 8032 (~128-bit security level), deterministik (tidak butuh RNG saat *signing*) | PKCS#1 v2.1 / RFC 8017 (~112–128-bit) | FIPS 186-4 (~128-bit), rentan jika nonce `k` bocor/berulang |
| **Ukuran Kunci & Signature** | Public key 32 byte, Signature 64 byte (ringkas di DB & JSON) | Public key 256–384 byte, Signature 256–384 byte | Public key 64 byte, Signature 64 byte (DER ~70–72 byte) |
| **Kecepatan & Risiko Implementasi** | Sangat cepat; tanpa parameter padding/nonce yang rawan salah konfigurasi | Pembangkitan kunci lambat; butuh konfigurasi salt length & MGF1 | Bergantung pada kualitas CSPRNG untuk setiap operasi `sign` |
| **Dukungan `node:crypto`** | Native (`generateKeyPairSync("ed25519")`, `sign(null, ...)`) | Native | Native |

### Keputusan
Memilih **Ed25519** dengan payload kanonik JSON + digest SHA-256 (`src/lib/crypto/signature.ts`) karena deterministik (menghilangkan risiko kegagalan nonce seperti pada ECDSA), ukuran tanda tangan sangat ringkas (64 byte), dan bebas dari kompleksitas padding RSA-PSS.

---

## 2. Keputusan 2 (Bagian B): Fitur Enkripsi Hibrida Paket Ekspor Rahasia

### Kebutuhan Produk
Eksportir perlu mengirimkan catatan negosiasi harga kontrak, nomor kontainer, atau lampiran sensitif kepada pembeli/mitra tertentu secara rahasia melalui infrastruktur bersama tanpa mengekspos isi kepada pihak lain atau admin jaringan.

### Perbandingan Alternatif

| Kriteria | Alternatif 1: **X25519 ECDH + HKDF-SHA256 + AES-256-GCM** (Dipilih) | Alternatif 2: **RSA-OAEP (SHA-256) + AES-256-GCM** |
| :--- | :--- | :--- |
| **Forward Secrecy per Paket** | **Ya** — menggunakan pasangan kunci *ephemeral* X25519 unik untuk setiap paket tersegel | **Tidak** — jika kunci privat RSA penerima bocor di masa depan, seluruh paket lama dapat didekripsi |
| **Derivasi Kunci (KDF)** | Standar **HKDF-SHA256** (RFC 5869) mengikat `salt` acak dan konteks `aadContext` | Kunci simetris dibungkus langsung oleh RSA-OAEP tanpa KDF kontekstual |
| **Efisiensi Ukuran Envelope** | Ephemeral public key X25519 hanya 32 byte (SPKI PEM ~113 byte) | Ciphertext key wrapping minimal 256–384 byte |
| **Kerahasiaan & Integritas** | AEAD **AES-256-GCM** (IV 96-bit, Auth Tag 128-bit, AAD terikat) | AEAD AES-256-GCM |

### Keputusan
Memilih **X25519 + HKDF-SHA256 + AES-256-GCM** (`src/lib/crypto/hybrid.ts`) karena memberikan *ephemeral forward secrecy* per paket, mengikat konteks aplikasi (`aadContext`) baik di HKDF `info` maupun di AAD AES-GCM, serta menggunakan kurva Montgomery X25519 yang modern dan tahan terhadap serangan *timing*.

---

## 3. Keputusan 3 (Bagian B): Penyimpanan & Siklus Hidup Kunci Privat (*Key Management*)

### Kebutuhan Produk
Kunci penandatangan (`Ed25519`) dan kunci pertukaran (`X25519`) harus dapat dibangkitkan, disimpan dengan aman, dirotasi secara berkala tanpa memutus verifikasi dokumen historis, serta dicabut seketika jika terjadi indikasi kompromi.

### Perbandingan Alternatif

| Kriteria | Alternatif 1: **Database Key Registry + AES-256-GCM Key Wrapping** (Dipilih) | Alternatif 2: **Static `.env` / File `.pem` di Disk Server** |
| :--- | :--- | :--- |
| **Rotasi & Pencabutan Dinamis** | **Mendukung penuh** status `ACTIVE`, `ROTATED`, dan `REVOKED` per `keyId` secara real-time | Sulit; butuh restart server dan tidak memiliki audit status historis |
| **Proteksi Kunci Privat at-Rest** | Kunci privat PKCS8 PEM dibungkus **AES-256-GCM** dengan `KEY_WRAPPING_SECRET` (env-only) sebelum masuk PostgreSQL | Plaintext di file sistem / variabel lingkungan |
| **Verifikasi Historis Pasca-Rotasi** | Kunci `ROTATED` menyimpan `rotatedAt` sehingga tanda tangan lama tetap dapat diverifikasi sementara penandatanganan baru memakai versi `ACTIVE` terbaru | Kunci lama sering tertimpa saat pembaruan `.env` |
| **Pencabutan Darurat (*Fail-Closed*)** | Status `REVOKED` langsung memblokir penandatanganan, dekripsi, dan verifikasi | Harus menghapus manual di semua node |

### Keputusan
Memilih **Database Key Registry (`CryptoKey`) dengan AES-256-GCM Key Wrapping** (`src/lib/crypto/key-manager.ts`), sehingga tidak ada kunci privat plaintext di repository maupun database, sambil mendukung pembangkitan, rotasi berversi, dan pencabutan *fail-closed*.
