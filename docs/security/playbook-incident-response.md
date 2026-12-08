# Playbook Incident Response — Nusantara Coffee Export Platform

> **Versi:** `sec-0.3`  
> **Cakupan:** Deteksi, Penahanan, Pemberantasan, Pemulihan, dan Evaluasi Pascainsiden  
> **Target RTO (Recovery Time Objective):** `<= 15 menit`  
> **Target RPO (Recovery Point Objective):** `<= 5 menit` (log/sesi) & `<= 24 jam` (snapshot DB harian)

---

## 1. Peran & Tanggung Jawab (Incident Response Team)

| Peran | Tanggung Jawab Utama |
| :--- | :--- |
| **Incident Commander (IC)** | Memimpin koordinasi insiden, menyetujui *decision point* kritis (isolasi layanan, rotasi kunci, deklarasi pemulihan), dan menandatangani laporan pascainsiden. |
| **Security Analyst / SOC** | Memantau `logs/alerts.jsonl` dan `logs/security.jsonl`, melakukan triase *True Positive* vs *False Positive*, mengumpulkan bukti forensik (timeline, IP, `seq`). |
| **Backend & Infra Engineer** | Mengeksekusi penahanan teknis (blokir IP di Nginx/UFW, rotasi `SESSION_SECRET` / `DATA_ENCRYPTION_KEY`, patch kode, dan menjalankan `security/backup-restore.ps1` / `.sh`). |
| **Communications / Stakeholder Lead** | Menyampaikan notifikasi ke pengguna terdampak (jika ada kebocoran PII kelas `CONFIDENTIAL`) serta menyusun ringkasan status untuk manajemen/dosen penguji. |

---

## 2. Decision Points (Titik Keputusan)

| ID | Tahap | Pertanyaan Keputusan | Opsi & Kriteria |
| :--- | :--- | :--- | :--- |
| **DP-1** | Triase Awal | Apakah alert pada `logs/alerts.jsonl` merupakan **True Positive (TP)** atau **False Positive (FP)**? | **FP:** Pola berasal dari typo pengguna (`<= 2` kali) atau *healthcheck* -> Catat & setel aturan (`detector.ts`).<br>**TP:** Terdapat bukti berulang/eksploitasi di `logs/security.jsonl` -> Lanjut ke DP-2. |
| **DP-2** | Klasifikasi Keparahan | Apa tingkat keparahan insiden (`LOW` / `MEDIUM` / `HIGH` / `CRITICAL`)? | **HIGH/CRITICAL:** Brute-force berhasil login, IDOR mengakses data pihak lain, atau SQLi/kompromi DB -> Aktifkan penahanan segera (< 5 menit). |
| **DP-3** | Persetujuan Penahanan | Apakah perlu memblokir IP atau memutus seluruh sesi aktif (`SESSION_SECRET` rotation)? | Jika penyerang hanya melakukan *probing* gagal -> Blokir IP di Nginx/UFW.<br>Jika token sesi diduga bocor -> Rotasi `SESSION_SECRET` (seluruh sesi lama invalid seketika). |
| **DP-4** | Go / No-Go Pemulihan | Apakah sistem dan integritas data sudah bersih untuk kembali melayani traffic? | Wajib lulus: (1) Patch/mitigasi terpasang, (2) Checksum SHA-256 backup/restore cocok, (3) `npm run test:run` 100% PASS. |
| **DP-5** | Penutupan Insiden | Apakah target RTO/RPO tercapai dan *action item* perbaikan sudah dicatat? | Dokumentasikan evaluasi pascainsiden dan jadwalkan perbaikan aturan deteksi/kontrol. |

---

## 3. Prosedur Penahanan (Containment)

### A. Penahanan Jangka Pendek (Short-Term — Target `< 5 menit`)
1. **Blokir Sumber Serangan:** Tambahkan aturan `deny <IP_PENYERANG>;` pada `security/nginx/nginx.conf` atau `sudo ufw deny from <IP_PENYERANG>` dan reload Nginx (`nginx -s reload`).
2. **Isolasi Akun Terkompromi:** Jika akun `EXPORTER`/`VERIFIER`/`ADMIN` dicurigai diambil alih, nonaktifkan atau reset `passwordHash` akun tersebut di PostgreSQL.
3. **Cabut Sesi Aktif:** Rotasi `SESSION_SECRET` pada environment produksi dan restart container `app_backend` sehingga seluruh cookie sesi HMAC lama langsung ditolak (`401`).

### B. Penahanan Jangka Panjang (Long-Term)
1. Pertahankan *evidence* log (`logs/security.jsonl`, `logs/alerts.jsonl`, `logs/nginx/access.jsonl`) dengan menyalin ke penyimpanan *read-only* sebelum pembersihan.
2. Perketat `limit_req_zone` pada Nginx jika serangan berasal dari banyak IP terdistribusi (*credential stuffing*).

---

## 4. Prosedur Pemberantasan & Pemulihan (Eradication & Recovery)

1. **Verifikasi Celah & Patch:** Perbaiki kerentanan atau aturan validasi yang dieksploitasi, lalu verifikasi dengan `npm run test:run` dan `npm run build`.
2. **Pemulihan Basis Data (Jika Terjadi Tampering/Destruksi):**
   - Ambil arsip backup terenkripsi terbaru (`.sql.enc.json`) yang memiliki checksum SHA-256 terverifikasi.
   - Jalankan skrip pemulihan (`security/backup-restore.ps1` atau `security/backup-restore.sh`).
   - Pastikan jumlah tabel dan baris sesuai sebelum mengarahkan traffic kembali.
3. **Rotasi Kunci:** Jika `DATA_ENCRYPTION_KEY` atau kredensial DB berpotensi terekspos, lakukan rotasi kunci dan perbarui `.env` produksi.
4. **Pemantauan Pascapemulihan:** Pantau `logs/security.jsonl` dan `logs/alerts.jsonl` selama 30 menit pertama setelah layanan dibuka kembali untuk memastikan tidak ada re-infeksi.

---

## 5. Target RTO & RPO

| Metrik | Target | Dasar Penetapan |
| :--- | :---: | :--- |
| **RTO** (*Recovery Time Objective*) | **`<= 15 menit`** | Waktu maksimal dari deklarasi insiden hingga aplikasi & database kembali beroperasi normal dengan integritas terverifikasi. |
| **RPO** (*Recovery Point Objective*) | **`<= 5 menit`** (Log/Audit) / **`<= 24 jam`** (Snapshot DB) | Batas maksimal kehilangan data yang dapat ditoleransi jika terjadi kegagalan sistem atau pemulihan dari backup terenkripsi. |
