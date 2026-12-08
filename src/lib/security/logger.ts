// src/lib/security/logger.ts
// Centralized Security Logger dengan timestamp UTC tersinkron (ISO-8601)
// Menulis log terstruktur ke file JSONL terpusat (logs/security.jsonl)

import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import type { NextRequest } from "next/server";

export type SecuritySeverity = "INFO" | "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export type SecurityEventType =
  | "AUTH_LOGIN_SUCCESS"
  | "AUTH_LOGIN_FAILED"
  | "AUTH_REGISTER_SUCCESS"
  | "AUTH_REGISTER_CONFLICT"
  | "AUTH_UNAUTHENTICATED"
  | "ACCESS_DENIED_IDOR"
  | "ACCESS_DENIED_RBAC"
  | "VALIDATION_FAILED"
  | "SUSPICIOUS_PAYLOAD"
  | "DOC_CREATED"
  | "DOC_UPDATED"
  | "DOC_DELETED"
  | "BACKUP_COMPLETED"
  | "RESTORE_COMPLETED";

export interface SecurityEventInput {
  eventType: SecurityEventType;
  severity: SecuritySeverity;
  actor: string;
  sourceIp: string;
  path: string;
  method: string;
  statusCode: number;
  outcome: "SUCCESS" | "DENIED" | "ERROR";
  details?: Record<string, unknown>;
}

export interface SecurityLogRecord extends SecurityEventInput {
  timestamp: string; // ISO-8601 UTC
  seq: number;
  service: string;
  host: string;
}

let sequenceCounter = 0;

export function getSecurityLogDir(): string {
  return process.env.SECURITY_LOG_DIR?.trim() || path.join(process.cwd(), "logs");
}

function appendJsonLine(fileName: string, record: unknown): void {
  try {
    const dir = getSecurityLogDir();
    fs.mkdirSync(dir, { recursive: true });
    const filePath = path.join(/*turbopackIgnore: true*/ dir, fileName);
    fs.appendFileSync(filePath, `${JSON.stringify(record)}\n`, "utf8");
  } catch (err) {
    // Jangan menjatuhkan request utama jika penulisan log disk gagal
    console.error("[security-logger] Gagal menulis log:", err);
  }
}

/**
 * Mengekstrak IP klien dari header proxy (X-Forwarded-For / X-Real-IP).
 */
export function extractClientIp(request: NextRequest): string {
  const xff = request.headers.get("x-forwarded-for");
  if (xff && xff.trim().length > 0) {
    return xff.split(",")[0].trim();
  }
  const realIp = request.headers.get("x-real-ip");
  if (realIp && realIp.trim().length > 0) {
    return realIp.trim();
  }
  return "127.0.0.1";
}

/**
 * Mencatat event keamanan terstruktur dengan waktu UTC tersinkron.
 */
export function writeSecurityLog(input: SecurityEventInput): SecurityLogRecord {
  sequenceCounter += 1;
  const record: SecurityLogRecord = {
    timestamp: new Date().toISOString(),
    seq: sequenceCounter,
    service: "nusantara-coffee-export",
    host: os.hostname(),
    ...input,
  };

  appendJsonLine("security.jsonl", record);

  if (process.env.SECURITY_LOG_STDOUT === "1") {
    console.info(JSON.stringify(record));
  }

  return record;
}

export function writeAlertLog(alert: unknown): void {
  appendJsonLine("alerts.jsonl", alert);
}
