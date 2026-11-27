// src/lib/api/document-schema.ts
// Skema validasi Zod untuk API v1 resource Document (body, path param, query param)
// Menggunakan kembali enum dari lib/schema.ts agar konsisten dengan formulir yang ada.

import { z } from "zod";
import { gradeEnum, jenisDocEnum } from "@/lib/schema";

export { gradeEnum, jenisDocEnum };

/** Status dokumen ekspor sesuai model Prisma Document */
export const statusDocEnum = z.enum(["Pending", "Verified", "Rejected"], {
  error: "Pilih status dokumen yang valid (Pending, Verified, atau Rejected)",
});
export type StatusDokumen = z.infer<typeof statusDocEnum>;

/**
 * Skema validasi path parameter `id` untuk model Document.
 * Tipe aktual di prisma/schema.prisma adalah `String @id @default(cuid())`.
 */
export const documentIdParamSchema = z.object({
  id: z
    .string()
    .trim()
    .min(1, "ID dokumen wajib diisi")
    .max(100, "ID dokumen maksimal 100 karakter")
    .regex(/^[a-zA-Z0-9_-]+$/, "Format ID dokumen tidak valid"),
});
export type DocumentIdParam = z.infer<typeof documentIdParamSchema>;

/** Skema body POST /api/v1/documents */
export const createDocumentV1Schema = z.object({
  title: z
    .string()
    .trim()
    .min(5, "Judul minimal 5 karakter")
    .max(120, "Judul maksimal 120 karakter"),
  type: jenisDocEnum,
  status: statusDocEnum.optional(),
  origin: z
    .string()
    .trim()
    .min(3, "Asal daerah minimal 3 karakter")
    .max(80, "Asal daerah maksimal 80 karakter"),
  grade: gradeEnum,
  uploader: z
    .string()
    .trim()
    .min(2, "Nama pengunggah minimal 2 karakter")
    .max(60, "Nama pengunggah maksimal 60 karakter"),
  notes: z
    .string()
    .trim()
    .max(300, "Catatan maksimal 300 karakter")
    .nullable()
    .optional(),
  sizeKB: z
    .number()
    .int("Ukuran file harus berupa bilangan bulat")
    .min(0, "Ukuran file tidak boleh negatif")
    .optional(),
});
export type CreateDocumentV1Input = z.infer<typeof createDocumentV1Schema>;

/** Skema body PATCH /api/v1/documents/[id] (minimal satu field harus dikirim) */
export const patchDocumentV1Schema = createDocumentV1Schema
  .partial()
  .refine((data) => Object.values(data).some((val) => val !== undefined), {
    message: "Minimal satu field harus diisi untuk pembaruan dokumen",
  });
export type PatchDocumentV1Input = z.infer<typeof patchDocumentV1Schema>;

/** Skema query parameter GET /api/v1/documents */
export const documentQueryV1Schema = z.object({
  page: z.coerce
    .number()
    .int("Parameter page harus berupa bilangan bulat")
    .min(1, "Parameter page minimal 1")
    .default(1),
  limit: z.coerce
    .number()
    .int("Parameter limit harus berupa bilangan bulat")
    .min(1, "Parameter limit minimal 1")
    .max(50, "Parameter limit maksimal 50")
    .default(10),
  status: statusDocEnum.optional(),
  type: jenisDocEnum.optional(),
  grade: gradeEnum.optional(),
  origin: z
    .string()
    .trim()
    .min(1, "Filter origin tidak boleh kosong")
    .max(80, "Filter origin maksimal 80 karakter")
    .optional(),
  q: z
    .string()
    .trim()
    .min(1, "Kata kunci pencarian tidak boleh kosong")
    .max(100, "Kata kunci pencarian maksimal 100 karakter")
    .optional(),
  sortBy: z
    .enum(["createdAt", "updatedAt", "title", "status", "sizeKB"])
    .default("createdAt"),
  sortOrder: z.enum(["asc", "desc"]).default("desc"),
});
export type DocumentQueryV1Input = z.infer<typeof documentQueryV1Schema>;
