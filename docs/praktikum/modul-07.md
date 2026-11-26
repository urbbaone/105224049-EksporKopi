# Dokumen Teknis Modul 7 — Debugging dan Telaah Kode

**Nama/NIM :** Bagas Efriliyanto Setiawan / 105224049  
**Mata Kuliah :** Praktikum Pengembangan Aplikasi Web (PAW)  
**Repositori :** https://github.com/urbbaone/105224049-EksporKopi  
**Lingkungan :** Next.js 16.4.0 (Turbopack), Node.js (`--inspect`), VS Code Debugger, Google Chrome  

---

## 1. Konfigurasi Debugger Full-Stack (`.vscode/launch.json`)

Untuk melakukan *debugging* terpadu pada aplikasi **Nusantara Coffee Export** (baik sisi *server-side* Node.js/Next.js maupun *client-side* browser Chrome), dibuat konfigurasi debugger pada berkas [`.vscode/launch.json`](../../.vscode/launch.json):

```json
{
  "version": "0.2.0",
  "configurations": [
    {
      "name": "Next.js: debug server-side",
      "type": "node-terminal",
      "request": "launch",
      "command": "npm run dev -- --inspect"
    },
    {
      "name": "Next.js: debug client-side",
      "type": "chrome",
      "request": "launch",
      "url": "http://localhost:3000"
    },
    {
      "name": "Next.js: debug full stack",
      "type": "node",
      "request": "launch",
      "program": "${workspaceFolder}/node_modules/next/dist/bin/next",
      "runtimeArgs": ["--inspect"],
      "skipFiles": ["<node_internals>/**"],
      "serverReadyAction": {
        "action": "debugWithChrome",
        "killOnServerStop": true,
        "pattern": "- Local:.+(https?://.+)",
        "uriFormat": "%s",
        "webRoot": "${workspaceFolder}"
      }
    }
  ]
}
```

Ringkasan ketiga konfigurasi di atas:
1. **`Next.js: debug server-side`**: Menjalankan `npm run dev -- --inspect` melalui `node-terminal` untuk melampirkan (*attach*) debugger pada proses server Next.js (Route Handlers, Server Components, Server Actions).
2. **`Next.js: debug client-side`**: Meluncurkan Google Chrome ke `http://localhost:3000` untuk men-debug komponen React di sisi klien (*Client Components*).
3. **`Next.js: debug full stack`**: Menjalankan biner Next.js secara langsung dengan flag `--inspect`, melewatkan modul internal Node.js (`skipFiles`), dan otomatis membuka sesi debugging Chrome (`serverReadyAction: "debugWithChrome"`) segera setelah log `- Local: http://localhost:3000` terdeteksi.

---

## 2. Dokumentasi Praktik Debugging (Screenshot 654–657)

### 2.1 Aktivasi Debugger Server-Side (`Next.js: debug server-side`)

![Debug Server-Side Next.js](../praktikum%207/Screenshot%20(654).png)

*Keterangan gambar (`Screenshot (654).png`):*
- Konfigurasi **`Next.js: debug server-side`** aktif dijalankan dari panel **Run and Debug**.
- Pada panel **Call Stack**, terlihat proses `npm-cli.js [10148]`, `next [11136]`, dan `start-server.js [17728]` berstatus `RUNNING`.
- Pada **Debug Console**, Next.js 16.4.0 (Turbopack) siap menerima koneksi di `http://localhost:3000` dengan **Debugger port: `9229`** dan memuat konfigurasi `.env` (`Ready in 3.3s`, `next.config.ts` dalam `257ms`).

---

### 2.2 Deteksi Konflik Proses Server Dev (`Another next dev server is already running`)

![Konflik Proses Next Dev](../praktikum%207/Screenshot%20(655).png)

*Keterangan gambar (`Screenshot (655).png`):*
- Saat mencoba menjalankan `next dev` tambahan di terminal PowerShell sementara sesi debugger `Next.js: debug server-side` masih aktif, Next.js mendeteksi *lock* pada proses yang sedang berjalan.
- Terminal menampilkan pesan: `Another next dev server is already running` dengan detail `Local: http://localhost:3000`, `PID: 17728`, dan lokasi log `.next\dev\logs\next-development.log`.
- Pesan diagnostik menyarankan penggunaan server yang sudah aktif atau menghentikan proses lama dengan `taskkill /PID 17728 /F` sebelum memulai sesi debugger baru.

---

### 2.3 Aktivasi Debugger Full-Stack (`Next.js: debug full stack`)

![Debug Full Stack Next.js](../praktikum%207/Screenshot%20(656).png)

*Keterangan gambar (`Screenshot (656).png`):*
- Setelah proses sebelumnya dihentikan, konfigurasi **`Next.js: debug full stack`** dijalankan melalui `node.exe --inspect .\node_modules\next\dist\bin\next`.
- **Debug Console** menunjukkan Next.js 16.4.0 (Turbopack) berjalan pada `http://localhost:3000` dengan **Debugger port: `9230`** (`Ready in 1366ms`).
- Pada panel **Call Stack**, debugger menempel secara bersamaan pada proses server (`next [9228]`, `start-server.js [11008]`) dan target browser **`Nusantara Coffee Export —...`** yang diluncurkan otomatis oleh `serverReadyAction`.
- Terlihat pula pesan non-fatal pada **Debug Console** terkait pembacaan *source map* chunk internal Turbopack (`hmr-client.ts`: `Unexpected token ... is not valid JSON`) yang tidak menghentikan jalannya aplikasi.

---

### 2.4 Verifikasi Peluncuran Browser Client-Side (`http://localhost:3000`)

![Tampilan Aplikasi pada Sesi Debug Chrome](../praktikum%207/Screenshot%20(657).png)

*Keterangan gambar (`Screenshot (657).png`):*
- Jendela Google Chrome terbuka secara otomatis oleh mekanisme `debugWithChrome` pada alamat `http://localhost:3000`.
- Halaman utama **Nusantara Coffee Export** tampil normal beserta bilah navigasi (`Beranda`, `Katalog`, `Tentang`, `Dashboard`, `Documents`, `Upload`), *hero section* (*"Export-Quality Coffee, Rigorous Standards"*), dan tombol aksi utama (`Explore Quality Process`, `Lihat Katalog Kopi`).
- Kondisi ini menandakan sesi *full-stack debugging* siap digunakan untuk menginspeksi *breakpoint* di sisi klien maupun server secara simultan.

---

## 3. Ringkasan Materi Debugging dan Telaah Kode

### 3.1 Pemilihan Fitur Debugger di VS Code

| Fitur Debugger | Mekanisme | Kapan Digunakan |
|---|---|---|
| **Breakpoint** | Menghentikan eksekusi program tepat pada baris target secara mutlak. | Memeriksa alur awal fungsi/Server Action, isi `formData`, serta menelusuri *call stack* langkah demi langkah. |
| **Conditional Breakpoint** | Menghentikan eksekusi hanya ketika ekspresi kondisi bernilai *truthy*. | Melacak anomali pada iterasi data dalam jumlah besar (misal: `doc.fee < 0` atau `index === 245`). |
| **Logpoint** | Mencetak nilai ekspresi ke *Debug Console* tanpa menjeda eksekusi. | Memantau *race condition*, *polling*, atau alur asinkron tanpa menghentikan server atau menambah `console.log`. |

### 3.2 Penanganan Galat Umum pada Next.js & Prisma
- **Kode Galat Prisma:**
  - `P2002`: Pelanggaran konstrain unik (`@unique`).
  - `P2003`: Pelanggaran integritas *foreign key*.
  - `P2025`: Record target untuk operasi `update`/`delete` tidak ditemukan.
- **Konversi Tipe & Validasi Input:** `Boolean("false")` bernilai `true` karena semua string non-kosong di JavaScript bersifat *truthy*. Input numerik dari form harus divalidasi (misal dengan Zod) agar string kosong tidak menghasilkan `NaN` saat dikirim ke Prisma.
- **Penggunaan `redirect()` di Next.js App Router:** `redirect()` bekerja dengan melempar error internal `NEXT_REDIRECT`, sehingga harus dipanggil di luar blok `try...catch` (atau di-*rethrow* menggunakan `isRedirectError(error)`).

### 3.3 Pasangan Telaah Kode (*Peer Review*)
- **Nama Pasangan Telaah:** Paulus Roberto Apolos Siagian
- **Repositori Pasangan:** https://github.com/pauluss-arch/Projek_AegisMedAI_PaulusSiagian

---

## 4. Kendala Teknis dan Penyelesaian

1. **Konflik Port & Lock `next dev` (`PID 17728`):**
   - *Kendala:* Menjalankan perintah `npm run dev` ketika sesi `Next.js: debug server-side` masih aktif memicu galat `Another next dev server is already running`.
   - *Penyelesaian:* Menghentikan sesi debugger sebelumnya (atau menjalankan `taskkill /PID 17728 /F`) sebelum berpindah ke konfigurasi `Next.js: debug full stack`.
2. **Peringatan *Source Map* Turbopack (`hmr-client.ts`):**
   - *Kendala:* Debug Console menampilkan pesan `Could not read source map ... Unexpected token ... is not valid JSON` saat `node --inspect` memuat chunk internal HMR Turbopack.
   - *Penyelesaian:* Mengabaikan peringatan internal chunk Turbopack tersebut dengan menambahkan `"skipFiles": ["<node_internals>/**"]` pada `.vscode/launch.json` agar fokus debugging tetap tertuju pada berkas kode aplikasi (`src/` dan `app/`).
