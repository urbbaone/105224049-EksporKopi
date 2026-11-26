# Tugas Pendahuluan Modul 7: Debugging dan Telaah Kode

- **Mata Kuliah:** Praktikum Pengembangan Aplikasi Web (PAW)
- **Nama Mahasiswa:** Bagas Efriliyanto Setiawan
- **NIM:** 105224049
- **Repositori Produk:** [https://github.com/urbbaone/105224049-EksporKopi](https://github.com/urbbaone/105224049-EksporKopi)
- **Tenggat:** Jumat, 6 November 2026, 13.30 WIB
- **Bobot:** 1,5% nilai akhir praktikum (bagian dari 6% Sub-CPMK 3)

---

## 1. Langkah Reproduksi Galat (Bug Reproduction Steps)

Berikut adalah dokumentasi langkah reproduksi untuk galat nyata yang pernah ditemui pada pengembangan produk **Nusantara Coffee Export**:

### A. Lingkungan (Environment)
- **OS:** Windows 11 Home Single Language (x64)
- **Runtime:** Node.js v26.7.0 / npm 11.x
- **Framework:** Next.js 16.4.0 (App Router, Server Actions)
- **ORM & Database:** Prisma ORM 7.10.1, PostgreSQL 18.6 (Docker Container)
- **Browser:** Google Chrome Versi 130.0.6723.70 (Official Build, 64-bit)

### B. Data Awal (Preconditions / Initial State)
1. Layanan kontainer PostgreSQL telah berjalan normal dan migrasi Prisma sudah dieksekusi (`prisma migrate deploy`).
2. Tabel `shipments` telah memiliki minimal satu data induk yang tersimpan:
   - `id`: `"ship_cm3k123abc001"`
   - `trackingNumber`: `"EXP-2026-IDN-001"`
   - `destination`: `"Hamburg, Germany"`
   - `totalKg`: `5000`
   - `status`: `"PENDING"`
3. Pengguna membuka peramban dan mengakses form pembuatan dokumen ekspor pada halaman `http://localhost:3000/documents/new`.

### C. Langkah Bernomor (Steps to Reproduce)
1. Buka peramban dan navigasikan ke URL `http://localhost:3000/documents/new`.
2. Pada field formulir **"Judul Dokumen"** (`title`), masukkan teks: `"Sertifikat Fitosanitari Kopi Gayo"`.
3. Pada dropdown **"Tipe Dokumen"** (`type`), pilih opsi `"Phytosanitary"`.
4. Pada field **"Biaya Legalisasi (USD)"** (`fee`), kosongkan input teks (atau biarkan string kosong `""`).
5. Pada dropdown/hidden field **"ID Pengiriman"** (`shipmentId`), pilih pengiriman `"EXP-2026-IDN-001"` (ID: `"ship_cm3k123abc001"`).
6. Klik tombol **"Simpan Dokumen"** (Submit) untuk memicu Server Action `createDocumentAction`.

### D. Hasil yang Diharapkan (Expected Result)
Sistem melakukan validasi formulir pada sisi server (menggunakan skema Zod) atau mengonversi input numerik kosong secara aman menjadi nilai baku `0`, lalu jika gagal validasi, menampilkan pesan galat form ramah pengguna (*user-friendly error message*): *"Biaya legalisasi harus diisi berupa angka positif"*, tanpa menyebabkan *unhandled exception* atau *crash*.

### E. Hasil Aktual (Actual Result)
Terjadi *Unhandled Runtime Exception* pada Server Action dengan pesan:
```text
PrismaClientValidationError: 
Invalid `prisma.document.create()` invocation:
{
  data: {
    title: 'Sertifikat Fitosanitari Kopi Gayo',
    type: 'Phytosanitary',
    fee: NaN, // atau 'Invalid Float provided'
    shipmentId: 'ship_cm3k123abc001'
  }
}
Argument `fee`: Got invalid value NaN on prisma.createOneDocument. Provided Float, expected Float.
```
Aplikasi menampilkan layar merah *Next.js Server Error Overlay* pada lingkungan dev (`500 Internal Server Error`), karena fungsi parsing `parseFloat(formData.get("fee"))` menghasilkan nilai `NaN` ketika string kosong dikirimkan, dan Prisma menolak nilai `NaN` untuk kolom bertipe `Float`.

### F. Frekuensi Kejadian (Frequency)
**100% (Selalu terjadi / Consistently reproducible)** setiap kali formulir penambahan dokumen disubmit dengan nilai field `fee` yang dikosongkan sebelum ditambahkan validasi Zod/fallback sanitasi `Number(val) || 0`.

---

## 2. Perbedaan Breakpoint, Conditional Breakpoint, dan Logpoint di VS Code

| Fitur Debugger | Mekanisme Kerja | Pengaruh terhadap Eksekusi Program | Kapan Tepat Digunakan (Skenario Spesifik) |
|---|---|---|---|
| **Breakpoint** | Menghentikan eksekusi kode tepat saat interpreter/runtime mencapai baris tersebut tanpa syarat apapun. | Eksekusi dibekukan (*paused*), memungkinkan inspeksi penuh call stack, scope variables, watch expressions, dan stepping (step over/into/out). | **Situasi:** Menyelidiki alur dasar Server Action yang selalu gagal dieksekusi sejak awal, misalnya memeriksa apakah fungsi `createShipment()` berhasil dipanggil saat tombol form ditekan dan melihat seluruh *payload* awal `formData`. |
| **Conditional Breakpoint** | Menghentikan eksekusi kode pada baris tertentu **hanya jika** ekspresi logika bernilai *truthy* (atau saat jumlah hit count terpenuhi). | Eksekusi tetap berjalan mulus selama kondisi `false`; eksekusi baru berhenti (*paused*) begitu kondisi terpenuhi. | **Situasi:** Melacak *bug* saat *looping* batch processing (misal iterasi ratusan record CSV impor dokumen ekspor), di mana galat hanya muncul pada baris data anomali tertentu, contoh ekspresi kondisi: `doc.fee < 0` atau `index === 245`. |
| **Logpoint** | Mencetak pesan diagnostik atau nilai ekspresi variabel ke *Debug Console* tanpa menghentikan jalannya eksekusi program. | Eksekusi **tidak pernah dijeda** (*non-blocking* / zero interruption), program terus berjalan dengan kecepatan penuh. | **Situasi:** Men-debug masalah *timing*, *race condition*, atau *websocket / real-time streaming* (seperti polling status pelacakan kapal `IN_TRANSIT`), di mana menghentikan program dengan breakpoint biasa akan merusak sinkronisasi waktu jaringan. Menggunakan logpoint ekspresi: `Status Shipment {item.trackingNumber} berubah: {item.status}` tanpa perlu mengotori *source code* dengan `console.log`. |

---

## 3. Arti Kode Galat Prisma (P2002, P2003, P2025) dan Contoh Kasus

Berikut adalah penjelasan kode galat Prisma ORM dan contoh kejadian pada relasi entitas **Item** (produk/barang) dan **Ulasan** (*Review*):

Asumsi skema Prisma:
- **Item** (Induk): `id` (PK), `sku` (`@unique`), `name`, `price`
- **Ulasan** (Anak): `id` (PK), `itemId` (FK references `Item.id`), `rating`, `comment`

### A. Prisma P2002 — *Unique Constraint Violation*
- **Arti Galat:** Terjadi pelanggaran konstrain unik (*Unique Constraint*). Prisma mencoba memasukkan (`create`) atau memperbarui (`update`) data pada kolom atau kombinasi kolom yang memiliki atribut `@unique`, tetapi nilai tersebut sudah ada di basis data.
- **Contoh Kasus pada Entitas Item/Ulasan:**
  - **Pada Item:** Kolom kode barang `sku` pada model `Item` bertipe unik (`sku String @unique`). Administrator mendaftarkan produk kopi baru dengan SKU `"ARABICA-GL-01"`. Jika sistem mencoba menambahkan entitas `Item` baru yang juga menggunakan SKU `"ARABICA-GL-01"`, Prisma akan melempar kode galat **P2002** (*Unique constraint failed on the constraint: `items_sku_key`*).
  - *(Alternatif pada Ulasan)*: Jika satu pengguna hanya diizinkan memberi satu ulasan per item menggunakan konstrain komposit `@@unique([userId, itemId])`, maka percobaan ulasan kedua akan memicu **P2002**.

### B. Prisma P2003 — *Foreign Key Constraint Violation*
- **Arti Galat:** Terjadi pelanggaran konstrain kunci asing (*Foreign Key Constraint*). Operasi gagal karena relasi antara tabel induk dan anak tidak valid pada level basis data.
- **Contoh Kasus pada Entitas Item/Ulasan:**
  - **Saat Create Ulasan:** Pengguna mencoba membuat entitas `Ulasan` baru dengan menyertakan `itemId: "item_99999"`. Namun, di dalam tabel `Item`, record dengan `id` tersebut tidak ditemukan (tidak pernah ada atau sudah terhapus). Basis data menolak penyimpanan karena melanggar integritas referensial dan Prisma melempar kode galat **P2003** (*Foreign key constraint failed on the field: `itemId`*).
  - **Saat Delete Item:** Administrator menghapus sebuah `Item` yang sudah memiliki 10 baris data `Ulasan`, sementara relasi foreign key pada skema Prisma tidak dikonfigurasi dengan *cascade delete* (`onDelete: Restrict` atau default tanpa cascade). Basis data menolak penghapusan induk untuk mencegah data ulasan yatim piatu (*orphaned records*), sehingga memicu **P2003**.

### C. Prisma P2025 — *Record to Update/Delete Not Found*
- **Arti Galat:** Operasi mutasi (`update`, `delete`, atau operasi bertarget tunggal lainnya) gagal karena rekaman (*record*) data yang menjadi target operasi berdasarkan kriteria pencarian (klausa `where`) tidak ditemukan di basis data.
- **Contoh Kasus pada Entitas Item/Ulasan:**
  - **Pada Ulasan:** Seorang pengguna mengklik tombol "Hapus Ulasan" pada antarmuka web untuk menghapus ulasan dengan ID `"rev_123"`. Kode mengeksekusi `prisma.ulasan.delete({ where: { id: "rev_123" } })`. Jika ulasan tersebut sudah dihapus sebelumnya (misalnya pengguna mengklik dua kali secara cepat atau sudah dimoderasi oleh admin), Prisma tidak menemukan record tersebut dan melempar galat **P2025** (*An operation failed because it depends on one or more records that were required but not found. Record to delete does not exist*).

---

## 4. Konsep JavaScript & Next.js: `Boolean("false")` dan `redirect()` dalam Blok `try`

### A. Mengapa `Boolean("false")` Bernilai `true`?
- **Spesifikasi ECMAScript (ToBoolean Conversion):**
  Dalam spesifikasi bahasa JavaScript (ECMAScript), konversi tipe data apapun ke boolean (*type coercion*) mengikuti aturan fungsi abstrak `ToBoolean`.
  Untuk tipe data **String**, spesifikasi menetapkan:
  - String kosong (`""` atau `''`) adalah satu-satunya string yang bernilai *falsy* (`Boolean("") === false`).
  - **Semua string non-kosong** (string dengan panjang karakter $\ge 1$) bernilai *truthy*, tanpa memedulikan teks atau semantik isi string tersebut.
- Karena `"false"` adalah string yang memiliki panjang 5 karakter (bukan string kosong), maka JavaScript mengevaluasinya sebagai nilai *truthy*.
- Nilai *falsy* bawaan dalam JavaScript hanya ada 8: `false`, `0`, `-0`, `0n` (BigInt), `""` (empty string), `null`, `undefined`, dan `NaN`. Karena string `"false"` bukan bagian dari 8 nilai tersebut, hasilnya adalah `true`.

### B. Mengapa `redirect()` Tidak Boleh Dipanggil di Dalam Blok `try`?
- **Mekanisme Kerja `redirect()` di Next.js App Router:**
  Pada Next.js (App Router / Server Actions), fungsi `redirect()` dari pustaka `next/navigation` dirancang bekerja dengan cara **melempar galat khusus internal** (*throwing a special Next.js internal error*), yaitu `NEXT_REDIRECT`.
- **Dampak jika diletakkan di dalam blok `try`:**
  Jika `redirect()` diletakkan di dalam blok `try`:
  ```typescript
  try {
    // Operasi simpan data...
    redirect("/dashboard"); // Melempar error NEXT_REDIRECT internal
  } catch (error) {
    // Blok catch ini akan MENANGKAP error NEXT_REDIRECT!
    console.error("Terjadi galat:", error);
    return { error: "Gagal memproses permintaan" };
  }
  ```
  Blok `catch` biasa akan salah mengira bahwa `NEXT_REDIRECT` adalah galat operasional/kegagalan aplikasi biasa. Akibatnya:
  1. Galat internal `NEXT_REDIRECT` tertelan (*swallowed*) oleh blok `catch`.
  2. Next.js tidak dapat menyelesaikan proses pengalihan rute (*redirect*) ke browser.
  3. Pengguna tetap tertahan di halaman semula dan sering kali malah disajikan respons galat palsu (*false error message*).
- **Praktik yang Benar:**
  1. Panggil `redirect()` di **luar** blok `try...catch` (setelah blok `try` berhasil dieksekusi).
  2. Atau, jika harus berada dalam `catch`, pastikan untuk memeriksa tipe galat dan melemparnya kembali (*re-throw*):
     ```typescript
     import { isRedirectError } from "next/dist/client/components/redirect-error";
     // ...
     catch (error) {
       if (isRedirectError(error)) throw error;
       // Penanganan galat lainnya...
     }
     ```

---

## 5. Pasangan Telaah Kode (*Peer Review*)

- **Nama Pasangan Telaah:** Paulus Roberto Apolos Siagian
- **URL Repositori Pasangan:** `https://github.com/pauluss-arch/Projek_AegisMedAI_PaulusSiagian`
- **Bukti Undangan Collaborator:**
![alt text](image.png)  

> *Catatan Penggunaan AI: Jawaban tugas pendahuluan ini disusun dengan bantuan AI (Antigravity Coding Assistant) untuk perumusan penjelasan konseptual spesifikasi ECMAScript ToBoolean, mekanisme internal Next.js NEXT_REDIRECT, mapping kode galat Prisma Engine, serta perapian struktur reproduksi galat.*

