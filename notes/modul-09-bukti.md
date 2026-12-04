# Bukti Verifikasi Modul 9 — Bagian 1 (Endpoint `/api/v1/cuaca`)

## 1. Uji `GET /api/v1/cuaca` (Status `200 OK`, `CUACA_API_URL=https://api.open-meteo.com/v1/forecast`)

```http
HTTP/1.1 200 OK
vary: rsc, next-router-state-tree, next-router-prefetch, next-router-segment-prefetch
cache-control: no-store
content-type: application/json
Date: Fri, 04 Dec 2026 08:38:42 GMT
Connection: keep-alive
Keep-Alive: timeout=5
Transfer-Encoding: chunked

{"suhuC":32.2,"waktu":"2026-12-04T15:30"}
```

## 2. Uji `GET /api/v1/cuaca` (Status `503 Service Unavailable`, `CUACA_API_URL=https://api.open-meteo.invalid/v1/forecast`)

```http
HTTP/1.1 503 Service Unavailable
vary: rsc, next-router-state-tree, next-router-prefetch, next-router-segment-prefetch
content-type: application/problem+json
Date: Fri, 04 Dec 2026 08:40:40 GMT
Connection: keep-alive
Keep-Alive: timeout=5
Transfer-Encoding: chunked

{"type":"https://api.nusantara-coffee.local/problems/service-unavailable","title":"Service Unavailable","status":503,"detail":"Layanan cuaca belum dapat dihubungi. Coba lagi beberapa saat.","instance":"/api/v1/cuaca"}
```

Log server saat kegagalan jaringan:
```text
cuaca: gagal TypeError
 GET /api/v1/cuaca 503 in 484ms (next.js: 359ms, application-code: 125ms)
```

---

# Bukti Verifikasi Modul 9 — Bagian 4 (`npm run test:run`)

```text
> my-app@0.1.0 test:run
> vitest run


 RUN  v5.1.2 C:/Users/lenovo/Documents/BAGAS/PEMWEB/my-app-export

 ✓ tests/api/document.test.ts (13 tests) 240ms
 ✓ tests/api/document-id.test.ts (8 tests) 228ms

 Test Files  2 passed (2)
      Tests  21 passed (21)
   Start at  16:10:19
   Duration  2.02s (import 52%, tests 32%, transform 16%, worker 1%)
```

Verifikasi isolasi basis data pengembangan (`coffee_export_db`, tabel `documents`):
- Jumlah baris sebelum uji: `6`
- Jumlah baris sesudah uji: `6`

---

# Bukti Verifikasi Modul 9 — Bagian 5 (Uji Mutasi & Verifikasi Akhir)

## 1. Uji Mutasi (`422` → `400` pada validasi POST)

```text
 FAIL  tests/api/document.test.ts > API /api/v1/documents > POST galat (field wajib kosong (title kosong)) mengembalikan 422 application/problem+json tanpa revalidateTag
AssertionError: expected 400 to be 422 // Object.is equality

- Expected
+ Received

- 422
+ 400
```

## 2. Verifikasi Akhir (`npm run test:run` setelah mutasi dikembalikan)

```text
 Test Files  4 passed (4)
      Tests  27 passed (27)
```
