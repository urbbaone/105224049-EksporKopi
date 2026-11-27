# Rencana & Hasil Uji Manual API v1 (`/api/v1/documents`)

Dokumen ini disusun berdasarkan kontrak aktual pada [openapi.yaml](file:///c:/Users/lenovo/Documents/BAGAS/PEMWEB/my-app-export/docs/api/openapi.yaml), skema Zod [document-schema.ts](file:///c:/Users/lenovo/Documents/BAGAS/PEMWEB/my-app-export/src/lib/api/document-schema.ts), dan route handler di `app/api/v1/documents/**`.
Catatan: Tidak ada file `prisma/seed.*` di workspace; uji menggunakan payload dummy sesuai model `Document`.

> **Catatan Status Pengujian DB Lokal**: Pada percobaan sebelumnya, PostgreSQL lokal mengembalikan `P2022` (*column `origin` of relation `documents` does not exist*). Karena perubahan/sinkronisasi skema DB (`npx prisma db push`) belum disetujui, kasus yang bergantung pada query/mutasi DB dikosongkan pada kolom **Actual** dan **Pass/Fail**.

---

## A. 15 Kasus Uji `curl`

Base URL: `http://localhost:3000/api/v1`
Placeholder ID: `<DOC_ID>` (diambil dari respons `POST` valid) dan `<NON_EXISTENT_ID>` (mis. `clxxxxxxxxxxxxxxxxxxxxxxxx`).

| No | Skenario | Perintah `curl` | Expected | Actual | Pass/Fail |
|---:|---|---|---|---|---|
| 1 | `GET` koleksi default (paginasi & meta) | `curl -i "http://localhost:3000/api/v1/documents"` | `200 OK`, JSON `{ data: [...], meta: { page: 1, limit: 10, total, totalPages } }` | | |
| 2 | `GET` koleksi dengan filter, search & sort | `curl -i "http://localhost:3000/api/v1/documents?page=1&limit=5&status=Pending&grade=Grade%201&q=Gayo&sortBy=createdAt&sortOrder=desc"` | `200 OK`, `data` terfilter dan `meta.limit == 5` | | |
| 3 | `GET` koleksi query tidak valid (`limit > 50`) | `curl -i "http://localhost:3000/api/v1/documents?limit=100"` | `400 Bad Request`, `Content-Type: application/problem+json` | | |
| 4 | `POST` buat dokumen valid | `curl -i -X POST "http://localhost:3000/api/v1/documents" -H "Content-Type: application/json" -d '{"title":"Gayo Arabica Grade 1 - Certificate","type":"Certificate","origin":"Aceh, Sumatra","grade":"Grade 1","uploader":"Bagas","notes":"Dummy uji","sizeKB":128}'` | `201 Created`, header `Location: /api/v1/documents/<DOC_ID>`, body `{ data: { id, status: "Pending", ... } }` | | |
| 5 | `POST` JSON rusak | `curl -i -X POST "http://localhost:3000/api/v1/documents" -H "Content-Type: application/json" -d '{bad'` | `400 Bad Request`, `Content-Type: application/problem+json` | `400`, `Content-Type: application/problem+json` | PASS |
| 6 | `POST` body tidak valid (Zod) | `curl -i -X POST "http://localhost:3000/api/v1/documents" -H "Content-Type: application/json" -d '{"title":"Abc"}'` | `422 Unprocessable Content`, `Content-Type: application/problem+json`, ada `errors[]` | `422`, `Content-Type: application/problem+json` | PASS |
| 7 | `GET` detail dokumen valid | `curl -i "http://localhost:3000/api/v1/documents/<DOC_ID>"` | `200 OK`, `{ data: { id: "<DOC_ID>", ... } }` | | |
| 8 | `GET` detail dengan format ID tidak valid | `curl -i "http://localhost:3000/api/v1/documents/bad!id"` | `400 Bad Request`, `Content-Type: application/problem+json` | `400`, `Content-Type: application/problem+json` | PASS |
| 9 | `GET` detail ID tidak ditemukan | `curl -i "http://localhost:3000/api/v1/documents/clxxxxxxxxxxxxxxxxxxxxxxxx"` | `404 Not Found`, `Content-Type: application/problem+json` | | |
| 10 | `GET` resource berelasi (`/related`) | `curl -i "http://localhost:3000/api/v1/documents/<DOC_ID>/related"` | `200 OK`, `{ data: { documentId, origin, relatedDocuments, relatedVarieties }, meta }` | | |
| 11 | `PATCH` pembaruan parsial valid | `curl -i -X PATCH "http://localhost:3000/api/v1/documents/<DOC_ID>" -H "Content-Type: application/json" -d '{"status":"Verified","notes":"Sudah diverifikasi"}'` | `200 OK`, `{ data: { status: "Verified", ... } }` | | |
| 12 | `PATCH` body kosong `{}` ditolak | `curl -i -X PATCH "http://localhost:3000/api/v1/documents/doc123" -H "Content-Type: application/json" -d '{}'` | `422 Unprocessable Content`, `Content-Type: application/problem+json` | `422`, `Content-Type: application/problem+json` | PASS |
| 13 | `PATCH` ID tidak ditemukan (`P2025`) | `curl -i -X PATCH "http://localhost:3000/api/v1/documents/clxxxxxxxxxxxxxxxxxxxxxxxx" -H "Content-Type: application/json" -d '{"status":"Verified"}'` | `404 Not Found`, `Content-Type: application/problem+json` | | |
| 14 | `PUT` tidak diimplementasikan | `curl -i -X PUT "http://localhost:3000/api/v1/documents/doc123" -H "Content-Type: application/json" -d '{"title":"Valid Title"}'` | `405 Method Not Allowed` | `405` | PASS |
| 15 | `DELETE` dokumen valid (`204` tanpa body) & uji `404` setelah dihapus | `curl -i -X DELETE "http://localhost:3000/api/v1/documents/<DOC_ID>"` | `204 No Content`, body kosong (`Content-Length: 0`) | | |

---

## B. 6 Kasus Uji Bruno / Thunder Client (dengan Assertion Status)

| No | Nama Request | Method & URL | Body / Params | Assertion (Bruno / Thunder Client) | Expected | Actual | Pass/Fail |
|---:|---|---|---|---|---|---|---|
| 1 | Create Document (Valid) | `POST http://localhost:3000/api/v1/documents` | `{"title":"Toraja Kalosi ICO Cert","type":"ICO Certificate","origin":"South Sulawesi","grade":"Grade 1","uploader":"Bagas"}` | `res.status == 201`, `res.headers.location` ada, `res.body.data.id` bertipe string | `201 Created` | | |
| 2 | List Documents (Filter & Limit) | `GET http://localhost:3000/api/v1/documents?page=1&limit=10&status=Pending` | Query: `page=1`, `limit=10`, `status=Pending` | `res.status == 200`, `res.body.data` adalah array, `res.body.meta.limit == 10` | `200 OK` | | |
| 3 | Get Document Detail | `GET http://localhost:3000/api/v1/documents/{{docId}}` | Path param `docId` dari request #1 | `res.status == 200`, `res.body.data.id == {{docId}}` | `200 OK` | | |
| 4 | Get Related Resources | `GET http://localhost:3000/api/v1/documents/{{docId}}/related` | Path param `docId` | `res.status == 200`, `res.body.data.relatedVarieties` adalah array | `200 OK` | | |
| 5 | Patch Document (Empty Body Validation) | `PATCH http://localhost:3000/api/v1/documents/{{docId}}` | `{}` | `res.status == 422`, `res.headers['content-type']` mengandung `application/problem+json` | `422 Unprocessable Content` | | |
| 6 | Delete Document (No Body) | `DELETE http://localhost:3000/api/v1/documents/{{docId}}` | — | `res.status == 204`, `res.body` kosong | `204 No Content` | | |
