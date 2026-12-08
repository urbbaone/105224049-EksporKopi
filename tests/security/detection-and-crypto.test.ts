import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  DATA_CLASSIFICATION_POLICY,
  decryptSensitiveField,
  encryptSensitiveField,
  maskEmail,
} from "@/src/lib/security/data-protection";
import {
  DEFAULT_DETECTION_CONFIG,
  detectSuspiciousPattern,
  recordSecurityEvent,
  resetDetectorState,
  type SecurityAlert,
} from "@/src/lib/security/detector";

describe("Keamanan Data & Deteksi Insiden (Tugas 3)", () => {
  let tempLogDir: string;

  beforeEach(() => {
    tempLogDir = fs.mkdtempSync(path.join(os.tmpdir(), "nce-sec-logs-"));
    process.env.SECURITY_LOG_DIR = tempLogDir;
    resetDetectorState();
  });

  afterEach(() => {
    delete process.env.SECURITY_LOG_DIR;
    fs.rmSync(tempLogDir, { recursive: true, force: true });
  });

  describe("1. Klasifikasi Data & Enkripsi At-Rest (AES-256-GCM)", () => {
    it("memiliki 4 kelas klasifikasi data lengkap (PUBLIC, INTERNAL, CONFIDENTIAL, RESTRICTED)", () => {
      const classes = DATA_CLASSIFICATION_POLICY.map((e) => e.classification);
      expect(classes).toContain("PUBLIC");
      expect(classes).toContain("INTERNAL");
      expect(classes).toContain("CONFIDENTIAL");
      expect(classes).toContain("RESTRICTED");
    });

    it("mengenkripsi dan mendekripsi field sensitif secara akurat serta menyamarkan email", () => {
      const secretNote = "Harga kontrak FOB: USD 8.45/kg — Buyer: Tokyo Roasters";
      const cipher = encryptSensitiveField(secretNote);

      expect(cipher).not.toContain("Tokyo Roasters");
      expect(cipher.split(":")).toHaveLength(3);
      expect(decryptSensitiveField(cipher)).toBe(secretNote);

      expect(maskEmail("eksportir.gayo@kopi.id")).toBe("ek***@kopi.id");
    });
  });

  describe("2. Centralized Security Logging & 3 Skenario Deteksi", () => {
    it("Skenario 1 (RULE-001): tidak memicu alert pada 2 typo login (FP prevention), memicu alert pada 5 gagal login (Brute-Force)", () => {
      // 2 kali gagal login -> normal user typo (tidak boleh memicu alert setelah tuning)
      for (let i = 0; i < 2; i++) {
        const res = recordSecurityEvent({
          eventType: "AUTH_LOGIN_FAILED",
          severity: "MEDIUM",
          actor: "us***@sintetis.test",
          sourceIp: "203.0.113.10",
          path: "/api/v1/auth/login",
          method: "POST",
          statusCode: 401,
          outcome: "DENIED",
        });
        expect(res.alerts).toHaveLength(0);
      }

      // Percobaan ke-3, ke-4 belum; percobaan ke-5 memicu RULE-001
      let triggeredAlerts: SecurityAlert[] = [];
      for (let i = 2; i < DEFAULT_DETECTION_CONFIG.bruteForceThreshold; i++) {
        const res = recordSecurityEvent({
          eventType: "AUTH_LOGIN_FAILED",
          severity: "MEDIUM",
          actor: "us***@sintetis.test",
          sourceIp: "203.0.113.10",
          path: "/api/v1/auth/login",
          method: "POST",
          statusCode: 401,
          outcome: "DENIED",
        });
        triggeredAlerts = res.alerts;
      }

      expect(triggeredAlerts).toHaveLength(1);
      expect(triggeredAlerts[0].ruleId).toBe("RULE-001");
      expect(triggeredAlerts[0].severity).toBe("HIGH");
    });

    it("Skenario 2 (RULE-002): memicu alert saat terjadi 3 kali percobaan akses IDOR/RBAC (403)", () => {
      let alerts: SecurityAlert[] = [];
      for (let i = 0; i < 3; i++) {
        const res = recordSecurityEvent({
          eventType: "ACCESS_DENIED_IDOR",
          severity: "MEDIUM",
          actor: "usr_sintetis_02",
          sourceIp: "198.51.100.25",
          path: `/api/v1/documents/doc_target_${i}`,
          method: "GET",
          statusCode: 403,
          outcome: "DENIED",
        });
        alerts = res.alerts;
      }

      expect(alerts).toHaveLength(1);
      expect(alerts[0].ruleId).toBe("RULE-002");
      expect(alerts[0].eventCount).toBe(3);
    });

    it("Skenario 3 (RULE-003): mendeteksi payload SQLi/XSS dan menulis log UTC tersinkron ke file terpusat", () => {
      const pattern = detectSuspiciousPattern("' OR 1=1 --");
      expect(pattern).not.toBeNull();

      const res = recordSecurityEvent({
        eventType: "SUSPICIOUS_PAYLOAD",
        severity: "HIGH",
        actor: "usr_sintetis_03",
        sourceIp: "192.0.2.77",
        path: "/api/v1/documents",
        method: "GET",
        statusCode: 400,
        outcome: "DENIED",
        details: { pattern },
      });

      expect(res.alerts).toHaveLength(1);
      expect(res.alerts[0].ruleId).toBe("RULE-003");
      expect(res.log.timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);

      const logContent = fs.readFileSync(
        path.join(tempLogDir, "security.jsonl"),
        "utf8"
      );
      const alertContent = fs.readFileSync(
        path.join(tempLogDir, "alerts.jsonl"),
        "utf8"
      );
      expect(logContent.trim().split("\n")).toHaveLength(1);
      expect(alertContent.trim().split("\n")).toHaveLength(1);
    });
  });
});
