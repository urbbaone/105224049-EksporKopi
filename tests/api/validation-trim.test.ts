import { describe, it, expect } from "vitest";
import { skemaUnggah } from "@/lib/schema";
import { createDocumentV1Schema } from "@/src/lib/api/document-schema";

describe("Normalisasi teks (.trim) dan penolakan input hanya spasi", () => {
  it("skemaUnggah menolak judul, asalDaerah, dan pengunggah yang hanya berisi spasi", () => {
    const result = skemaUnggah.safeParse({
      judul: "     ",
      jenisDokumen: "Certificate",
      asalDaerah: "   ",
      gradKopi: "Grade 1",
      pengunggah: "  ",
      tanggalDokumen: "2026-12-09",
      konfirmasiKeabsahan: true,
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      const fields = result.error.issues.map((i) => i.path[0]);
      expect(fields).toContain("judul");
      expect(fields).toContain("asalDaerah");
      expect(fields).toContain("pengunggah");
    }
  });

  it("createDocumentV1Schema menolak title, origin, dan uploader yang hanya berisi spasi", () => {
    const result = createDocumentV1Schema.safeParse({
      title: "       ",
      type: "Invoice",
      origin: "   ",
      grade: "Grade 1",
      uploader: "   ",
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      const fields = result.error.issues.map((i) => i.path[0]);
      expect(fields).toContain("title");
      expect(fields).toContain("origin");
      expect(fields).toContain("uploader");
    }
  });
});
