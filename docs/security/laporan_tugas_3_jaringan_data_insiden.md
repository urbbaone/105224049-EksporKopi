# Laporan Tugas 3: Keamanan Jaringan dan Data serta Deteksi dan Respons Insiden

**Tag Rilis:** `sec-0.3`  
**Proyek:** Nusantara Coffee Export Platform  
**Cakupan:** Bagian A (Kontrol Jaringan & Data — 50 Poin) & Bagian B (Deteksi & Respons Insiden — 50 Poin)

---

# BAGIAN A: Kontrol Jaringan dan Data

## A.1 Firewall, Segmentasi Jaringan, TLS, dan Kebersihan Secrets

### 1. Firewall & Segmentasi Jaringan
Arsitektur jaringan (`docker-compose.yml` dan `security/firewall-rules.sh`) menerapkan prinsip *defense-in-depth* dan *least privilege*:
- **Segmentasi Bridge Network:**
  - `frontend_net`: hanya menghubungkan `reverse_proxy` (Nginx non-privileged) ke jaringan eksternal.
  - `backend_isolated` (`internal: true`): jaringan terisolasi tanpa akses keluar/masuk langsung dari host atau internet; menghubungkan `reverse_proxy`, `app_backend` (Next.js port `3000`), dan `database` (PostgreSQL port `5432`).
- **Layanan Terbuka vs Tertutup:**
  - Port `80` (HTTP redirect ke HTTPS) dan `443` (HTTPS TLS 1.2/1.3) **hanya** dibuka pada `reverse_proxy`.
  - Port `3000` dan `5432` **tidak memiliki deklarasi `ports:`** pada `docker-compose.yml` (hanya `expose` internal) dan diblokir di level host melalui `security/firewall-rules.sh` (`ufw deny 3000/tcp`, `ufw deny 5432/tcp`, `ufw default deny incoming`).
  - Saat pemindaian `nmap` dari perangkat klien/laptop terhadap IP server produksi, hanya port `22`, `80`, dan `443` yang terbuka; port `3000` dan `5432` tidak terekspos.

### 2. Konfigurasi TLS Tanpa Protokol Usang
Konfigurasi `security/nginx/nginx.conf` menegakkan enkripsi transport modern:
- **Protokol Diizinkan:** `ssl_protocols TLSv1.2 TLSv1.3;` (SSLv2, SSLv3, TLS 1.0, dan TLS 1.1 dinonaktifkan sepenuhnya).
- **Cipher Suites Modern:** `ECDHE-ECDSA-AES128-GCM-SHA256`, `ECDHE-RSA-AES128-GCM-SHA256`, `ECDHE-ECDSA-AES256-GCM-SHA384`, `ECDHE-RSA-AES256-GCM-SHA384`, `ECDHE-ECDSA-CHACHA20-POLY1305`, `ECDHE-RSA-CHACHA20-POLY1305`.
- **Redirect & HSTS:** Seluruh traffic port `80` (`8080` internal) dialihkan `301` ke HTTPS, disertai header `Strict-Transport-Security: max-age=31536000; includeSubDomains`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, dan `Referrer-Policy: strict-origin-when-cross-origin`.
- **Rate Limiting Proxy:** `limit_req_zone` diterapkan pada `/api/v1/auth/` (`10r/m`, `burst=5`) untuk menahan *brute-force* di lapisan edge.

### 3. Kebersihan Secrets pada Riwayat Git
- File `.gitignore` mengecualikan `.env*` (kecuali `.env.example`), `*.pem`, `*.key`, `*.crt`, `security/certs/`, `logs/`, dan `backups/`.
- Seluruh variabel sensitif (`POSTGRES_PASSWORD`, `SESSION_SECRET`, `DATA_ENCRYPTION_KEY`) pada `docker-compose.yml` diparameterisasi menggunakan environment variable (`${VAR:?...}`).
- Pemindaian riwayat penuh Git (`security/check-secrets.ps1`):
  - Tidak ditemukan file `.env`, `.env.local`, `.env.test`, `*.pem`, atau `*.key` di seluruh riwayat commit.
  - Tidak ditemukan private key (`BEGIN * PRIVATE KEY`) maupun token API (`AKIA*`, `ghp_*`).
  - Placeholder dev password `coffee_secure_pass` yang sempat tercatat pada `docker-compose.yml` di `sec-0.2` (commit `98b87a0`) telah dihapus dan diparameterisasi pada `sec-0.3`.

---

## A.2 Klasifikasi Data, Perlindungan Data, dan Uji Pemulihan Backup

### 1. Klasifikasi dan Perlindungan Data (`src/lib/security/data-protection.ts`)

| Kelas Data | Aset / Field | Perlindungan Penyimpanan (*At-Rest*) | Perlindungan Transmisi (*In-Transit*) |
| :--- | :--- | :--- | :--- |
| **PUBLIC** | Katalog kopi, halaman `/origins`, `/about` | Kontrol integritas Git | TLS 1.2 / 1.3 + HSTS |
| **INTERNAL** | Metadata dokumen (`title`, `origin`, `grade`, `status`) | PostgreSQL di `backend_isolated` + kontrol RBAC | TLS 1.2 / 1.3 + Cookie `HttpOnly` |
| **CONFIDENTIAL** | PII (`email`, `name`), catatan sensitif (`notes`) | Enkripsi field-level **AES-256-GCM** (`encryptSensitiveField`) + `maskEmail()` di log | TLS 1.2 / 1.3 + cek kepemilikan (IDOR) |
| **RESTRICTED** | `passwordHash`, `SESSION_SECRET`, `DATA_ENCRYPTION_KEY` | **PBKDF2-HMAC-SHA512** (`100.000` iterasi, salt CSPRNG 16-byte) / env-only | TLS 1.3; tidak pernah dikirim ke klien |

### 2. Uji Pemulihan Backup dengan Waktu Tercatat (`security/backup-restore.ps1`)
Pengujian pemulihan nyata dijalankan terhadap PostgreSQL 18 (`produk_test` -> arsip backup terenkripsi AES-256-GCM -> pemulihan ke `produk_restore_test`):
- **Durasi Backup (`pg_dump`):** `614 ms` (ukuran dump `4.934 bytes`).
- **Integritas & Enkripsi:** SHA-256 `e1807a1e467f01f0c0a411ceec8f5f7bd38265f2f52d3b5f57fe44f2c9decd47`, dienkripsi dengan AES-256-GCM (`.sql.enc.json`), file plaintext langsung dihapus.
- **Waktu Pemulihan Total (RTO Aktual):** **`1.907 ms` (`1,91 detik`)** (mencakup pembuatan DB bersih, dekripsi, verifikasi checksum SHA-256, dan restore `psql`).
- **Verifikasi Integritas:** Jumlah tabel pada DB sumber (`3`) sama persis dengan DB hasil pemulihan (`3`).

---

## A.3 Analisis Hasil Uji Terhadap Risiko Prioritas (Sebelum vs Sesudah)

Mengacu pada `docs/security/risk-register.md` (yang memisahkan **risiko data contoh/prototipe** dari **risiko transaksi operasional**) dan hasil uji RBAC pada kode server (`src/lib/auth/rbac.ts`, `tests/security/access-control.test.ts`):

| ID Risiko | Ancaman & Lapisan | Skor Sebelum (L × D) | Kontrol Terpasang (Tugas 2 & Tugas 3) | Skor Sesudah (L × D) | Status & Risiko Tersisa (*Residual Risk*) beserta Alasannya |
| :--- | :--- | :---: | :--- | :---: | :--- |
| **R-01** | Tidak ada autentikasi pengguna (**Operasional**) | **20** (5 × 4) | Autentikasi PBKDF2-HMAC-SHA512 + HMAC cookie `HttpOnly` + `requireAuth()` + `RULE-001` deteksi brute-force + Nginx `limit_req` | **4** (1 × 4) | **Turun Signifikan.** *Residual:* Token sesi bersifat *stateless* (TTL 24 jam) sehingga jika cookie dicuri sebelum kedaluwarsa, token tetap valid sampai `SESSION_SECRET` dirotasi. |
| **R-02** | Data terekspos di JS bundle / DB (**Data Contoh:** 5×2=10 → **Operasional:** 5×4=20) | **10** *(Prototipe)* / **20** *(Operasional)* | Pemisahan katalog publik (`src/content/coffees.ts`) vs data operasional di PostgreSQL (`backend_isolated`), enkripsi field-level AES-256-GCM (`data-protection.ts`) & backup terenkripsi | **2** *(Prototipe)* / **4** *(Operasional)* | **Turun Signifikan.** Data contoh publik tetap diizinkan tampil di UI katalog, sedangkan data operasional terlindungi enkripsi. *Residual:* Bergantung pada kerahasiaan `DATA_ENCRYPTION_KEY` di host. |
| **R-03** | Tidak ada otorisasi / RBAC & IDOR (**Operasional**) | **20** (5 × 4) | RBAC server-side (`canReadDocument`, `canUpdateDocument`, `canDeleteDocument`), cek `ownerId` di Prisma, uji `SEC-01` s/d `SEC-11` pada endpoint asli, dan `RULE-002` deteksi `403` | **3** (1 × 3) | **Turun Signifikan.** *Residual:* Endpoint baru di masa depan berisiko regresi jika lupa memanggil `requireAuth` / helper RBAC (dimitigasi dengan suite Vitest otomatis). |
| **R-04** | Manipulasi UI browser vs status dokumen (**Data Contoh UI:** 4×2=8 → **Operasional:** 4×3=12) | **8** *(UI)* / **12** *(Operasional)* | Server-side single source of truth + validasi Zod ketat + audit log `DOC_CREATED` / `DOC_UPDATED` / `DOC_DELETED` | **2** *(UI)* / **4** *(Operasional)* | **Turun.** Manipulasi React state di browser tidak pernah mengubah database server. *Residual:* Belum menerapkan digital signature asimetris per dokumen untuk non-repudiation pihak ketiga. |
| **R-05** | Man-in-the-Middle (MitM) pada HTTP (**Operasional**) | **12** (3 × 4) | Nginx reverse proxy TLS 1.2/1.3 only, redirect HTTP→HTTPS, dan header `HSTS` | **2** (1 × 2) | **Turun Signifikan.** *Residual:* Lingkungan dev lokal yang memakai sertifikat *self-signed* memunculkan peringatan browser hingga memakai CA terpercaya (Let's Encrypt) di domain publik. |

---

# BAGIAN B: Deteksi dan Respons Insiden

## B.1 Security Logging Terpusat & Waktu Tersinkron

- **Implementasi Aplikasi (`src/lib/security/logger.ts`):**
  - Seluruh event autentikasi (`/api/v1/auth/login`, `/register`) dan akses dokumen (`/api/v1/documents/**`) dicatat dalam format JSON terstruktur (`logs/security.jsonl`) dan alert ke `logs/alerts.jsonl`.
  - Setiap log memuat `timestamp` **UTC ISO-8601** (`YYYY-MM-DDTHH:mm:ss.sssZ`) yang tersinkronisasi dengan jam sistem host/NTP, `seq` monotonik, `service`, `host`, `eventType`, `severity`, `actor` (disamarkan dengan `maskEmail()`), `sourceIp`, `path`, `method`, `statusCode`, dan `outcome`.
- **Log Reverse Proxy (`security/nginx/nginx.conf`):**
  - Nginx mencatat `access.jsonl` dengan `$time_iso8601`, `$ssl_protocol`, `$ssl_cipher`, `$status`, dan `$remote_addr` ke direktori log terpusat.

## B.2 Tiga Skenario Serangan & Aturan Deteksi (`src/lib/security/detector.ts`)

| Rule ID | Skenario Serangan | Kondisi Pemicu (*Trigger*) | Severity | Cara Memicu Ulang Saat Demo |
| :--- | :--- | :--- | :---: | :--- |
| **RULE-001** | **Brute-Force / Credential Stuffing Login** | `>= 5` event `AUTH_LOGIN_FAILED` (`401`) dari `sourceIp` & `actor` sama dalam `60 detik` | `HIGH` | `npx vitest run tests/security/detection-and-crypto.test.ts` atau `node security/demo-attacks.mjs` |
| **RULE-002** | **IDOR / Privilege Escalation Probe** | `>= 3` event `ACCESS_DENIED_IDOR` / `ACCESS_DENIED_RBAC` (`403`) dalam `120 detik` | `HIGH` | `npx vitest run tests/security/detection-and-crypto.test.ts` |
| **RULE-003** | **Injection / Malicious Payload Probe** | Pola SQLi/XSS/Path Traversal pada query (`detectSuspiciousPattern`) atau `>= 10` `VALIDATION_FAILED` dalam `30 detik` | `HIGH` / `MEDIUM` | `node security/demo-attacks.mjs` (kirim `?q=' UNION SELECT ...`) atau Vitest |

## B.3 Analisis Peringatan (True Positive vs False Positive) & Rule Tuning

| Kasus Uji / Kejadian | Bukti Log (`security.jsonl`) | Klasifikasi | Alasan & Penyetelan Aturan (*Rule Tuning*) |
| :--- | :--- | :---: | :--- |
| Pengguna sah salah ketik password 2× dari IP internal `10.10.1.15` | 2 event `AUTH_LOGIN_FAILED` dalam 10 detik, lalu berhasil `AUTH_LOGIN_SUCCESS` | **False Positive (FP)** *(pada threshold awal `2`)* | **Tuning:** `bruteForceThreshold` dinaikkan dari `2` menjadi **`5`** dalam jendela `60 detik` agar typo normal pengguna tidak memicu alarm SOC. |
| Probe otomatis `/api/v1/health` atau `/api/v1/cuaca` menghasilkan error sementara | Request berulang ke endpoint publik non-sensitif | **False Positive (FP)** | **Tuning:** Menambahkan `ignoredPaths: ["/api/v1/health", "/api/v1/cuaca"]` pada `DEFAULT_DETECTION_CONFIG`. |
| 5× `AUTH_LOGIN_FAILED` beruntun dari `203.0.113.55` ke `ad***@kopi.id` | 5 event `401` dalam `< 5 detik`, memicu `ALT-*-R001` | **True Positive (TP)** | Pola otomatis tanpa jeda manusia; memicu `RULE-001` (`HIGH`) untuk blokir IP. |
| 3× `ACCESS_DENIED_IDOR` (`403`) pada `/api/v1/documents/doc_target_0..2` | 3 event `403` oleh `usr_attacker_09` dalam `< 10 detik`, memicu `ALT-*-R002` | **True Positive (TP)** | Upaya enumerasi dokumen milik eksportir lain; memicu `RULE-002` (`HIGH`). |
| Parameter `?q=' UNION SELECT email, passwordHash FROM users --` | `SUSPICIOUS_PAYLOAD` dengan pola `(\bunion\b.*\bselect\b...)`, memicu `ALT-*-R003` | **True Positive (TP)** | Indikasi eksplisit percobaan SQL Injection; langsung memicu `RULE-003` (`HIGH`). |

## B.4 Playbook Incident Response
Playbook lengkap tersedia pada [playbook-incident-response.md](file:///c:/Users/lenovo/Documents/BAGAS/PEMWEB/my-app-export/docs/security/playbook-incident-response.md), mencakup peran tim (IC, SOC, Backend/Infra Engineer, Comms Lead), 5 *decision points* (`DP-1` s/d `DP-5`), langkah penahanan jangka pendek/panjang, prosedur pemulihan, serta target **RTO `<= 15 menit`** dan **RPO `<= 5 menit` (log) / `<= 24 jam` (snapshot DB)**.

## B.5 Simulasi Insiden End-to-End & Evaluasi Pascainsiden

### Skenario Simulasi: Kombinasi Brute-Force & Upaya Tampering Data
1. **T+00:00 (Deteksi):** Penyerang (`203.0.113.55`) mengirim 5 percobaan login gagal ke `/api/v1/auth/login` -> `RULE-001` memicu alert `HIGH` di `logs/alerts.jsonl`.
2. **T+01:30 (Triase — DP-1 & DP-2):** Security Analyst memeriksa `logs/security.jsonl` (terkonfirmasi **True Positive**, 5 event `401` beruntun dalam 3 detik) dan mengklasifikasikan insiden sebagai `HIGH`.
3. **T+03:00 (Penahanan — DP-3):** Backend/Infra Engineer menambahkan `deny 203.0.113.55;` pada konfigurasi Nginx + UFW serta merotasi `SESSION_SECRET` untuk memutus sesi aktif.
4. **T+05:00 (Pemulihan & Verifikasi — DP-4):** Karena ada indikasi percobaan modifikasi data, tim menjalankan `security/backup-restore.ps1` untuk memulihkan database dari snapshot terenkripsi terbaru (`1,91 detik`), lalu menjalankan `npm run test:run` (50/50 tests PASS).
5. **T+07:00 (Penutupan — DP-5):** Layanan kembali normal dan dipantau selama 30 menit tanpa anomali lanjutan.

### Evaluasi Ketercapaian RTO/RPO & Perbaikan Konkret
- **Ketercapaian RTO:** Total waktu pemulihan simulasi adalah **`~7 menit`** (dengan pemulihan DB aktual **`1,91 detik`**), **TERCAPAI** di bawah target **`<= 15 menit`**.
- **Ketercapaian RPO:** Tidak ada kehilangan data transaksi di luar jendela snapshot harian (`RPO <= 24 jam`), dan log audit tersinkronisasi penuh hingga detik terakhir (`RPO = 0` untuk event tercatat).
- **Perbaikan Konkret Pascainsiden:**
  1. Menambahkan *account lockout* sementara (exponential backoff) di lapisan aplikasi selain `limit_req` Nginx.
  2. Mengotomatiskan pengiriman notifikasi webhook (Slack/Email) saat `alerts.jsonl` menerima event `HIGH`/`CRITICAL`.
  3. Menjadwalkan cron backup terenkripsi setiap 6 jam untuk memperketat RPO database dari 24 jam menjadi 6 jam.
