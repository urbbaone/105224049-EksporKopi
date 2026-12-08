// src/lib/security/detector.ts
// Mesin Deteksi Anomali & Peringatan Keamanan (SIEM-lite)
// Mendukung 3 aturan deteksi utama + tuning threshold & allowlist untuk menekan False Positive

import {
  writeAlertLog,
  writeSecurityLog,
  type SecurityEventInput,
  type SecurityLogRecord,
  type SecuritySeverity,
} from "./logger";

export interface DetectionConfig {
  bruteForceThreshold: number; // Tuned: 5 (sebelumnya 2 -> FP pada typo user)
  bruteForceWindowMs: number;
  idorThreshold: number;
  idorWindowMs: number;
  validationBurstThreshold: number;
  validationBurstWindowMs: number;
  ignoredPaths: string[];
}

export const DEFAULT_DETECTION_CONFIG: DetectionConfig = {
  bruteForceThreshold: 5,
  bruteForceWindowMs: 60_000,
  idorThreshold: 3,
  idorWindowMs: 120_000,
  validationBurstThreshold: 10,
  validationBurstWindowMs: 30_000,
  ignoredPaths: ["/api/v1/health", "/api/v1/cuaca"],
};

export interface SecurityAlert {
  alertId: string;
  ruleId: "RULE-001" | "RULE-002" | "RULE-003";
  ruleName: string;
  severity: SecuritySeverity;
  triggeredAt: string; // ISO-8601 UTC
  sourceIp: string;
  actor: string;
  eventCount: number;
  summary: string;
  evidenceSeqs: number[];
}

interface WindowEntry {
  ts: number;
  seq: number;
}

const loginFailureWindows = new Map<string, WindowEntry[]>();
const idorWindows = new Map<string, WindowEntry[]>();
const validationWindows = new Map<string, WindowEntry[]>();

const SUSPICIOUS_PATTERNS: RegExp[] = [
  /(\bunion\b.*\bselect\b|\bor\b\s+1\s*=\s*1|;\s*drop\s+table)/i,
  /(<script\b|javascript:|onerror\s*=)/i,
  /(\.\.[/\\]){2,}/,
];

/**
 * Memeriksa apakah string mengandung pola serangan injeksi (SQLi / XSS / Path Traversal).
 */
export function detectSuspiciousPattern(input: string): string | null {
  for (const pattern of SUSPICIOUS_PATTERNS) {
    if (pattern.test(input)) {
      return pattern.source;
    }
  }
  return null;
}

function pushAndCount(
  store: Map<string, WindowEntry[]>,
  key: string,
  nowMs: number,
  windowMs: number,
  seq: number
): WindowEntry[] {
  const cutoff = nowMs - windowMs;
  const existing = store.get(key) ?? [];
  const filtered = existing.filter((entry) => entry.ts >= cutoff);
  filtered.push({ ts: nowMs, seq });
  store.set(key, filtered);
  return filtered;
}

/**
 * Mereset state sliding window (berguna untuk isolasi pengujian).
 */
export function resetDetectorState(): void {
  loginFailureWindows.clear();
  idorWindows.clear();
  validationWindows.clear();
}

/**
 * Mencatat event ke centralized log dan mengevaluasi aturan deteksi.
 */
export function recordSecurityEvent(
  input: SecurityEventInput,
  config: DetectionConfig = DEFAULT_DETECTION_CONFIG
): { log: SecurityLogRecord; alerts: SecurityAlert[] } {
  const log = writeSecurityLog(input);
  const alerts: SecurityAlert[] = [];

  if (config.ignoredPaths.includes(input.path)) {
    return { log, alerts };
  }

  const nowMs = Date.parse(log.timestamp);

  // RULE-001: Brute-Force / Credential Stuffing Login
  if (input.eventType === "AUTH_LOGIN_FAILED") {
    const key = `bf:${input.sourceIp}:${input.actor}`;
    const entries = pushAndCount(
      loginFailureWindows,
      key,
      nowMs,
      config.bruteForceWindowMs,
      log.seq
    );
    if (entries.length >= config.bruteForceThreshold) {
      const alert: SecurityAlert = {
        alertId: `ALT-${log.seq}-R001`,
        ruleId: "RULE-001",
        ruleName: "Brute-Force / Credential Stuffing Login",
        severity: "HIGH",
        triggeredAt: log.timestamp,
        sourceIp: input.sourceIp,
        actor: input.actor,
        eventCount: entries.length,
        summary: `Terdeteksi ${entries.length} kegagalan login beruntun dari IP ${input.sourceIp} untuk akun ${input.actor} dalam ${config.bruteForceWindowMs / 1000}s.`,
        evidenceSeqs: entries.map((e) => e.seq),
      };
      alerts.push(alert);
      writeAlertLog(alert);
    }
  }

  // RULE-002: IDOR / Broken Access Control Probe
  if (
    input.eventType === "ACCESS_DENIED_IDOR" ||
    input.eventType === "ACCESS_DENIED_RBAC"
  ) {
    const key = `idor:${input.sourceIp}:${input.actor}`;
    const entries = pushAndCount(
      idorWindows,
      key,
      nowMs,
      config.idorWindowMs,
      log.seq
    );
    if (entries.length >= config.idorThreshold) {
      const alert: SecurityAlert = {
        alertId: `ALT-${log.seq}-R002`,
        ruleId: "RULE-002",
        ruleName: "IDOR / Privilege Escalation Probe",
        severity: "HIGH",
        triggeredAt: log.timestamp,
        sourceIp: input.sourceIp,
        actor: input.actor,
        eventCount: entries.length,
        summary: `Terdeteksi ${entries.length} percobaan akses terlarang (403) oleh ${input.actor} dari IP ${input.sourceIp} dalam ${config.idorWindowMs / 1000}s.`,
        evidenceSeqs: entries.map((e) => e.seq),
      };
      alerts.push(alert);
      writeAlertLog(alert);
    }
  }

  // RULE-003: Input Injection / Malicious Payload Probe
  if (input.eventType === "SUSPICIOUS_PAYLOAD") {
    const alert: SecurityAlert = {
      alertId: `ALT-${log.seq}-R003`,
      ruleId: "RULE-003",
      ruleName: "Injection / Malicious Payload Probe",
      severity: "HIGH",
      triggeredAt: log.timestamp,
      sourceIp: input.sourceIp,
      actor: input.actor,
      eventCount: 1,
      summary: `Terdeteksi pola payload mencurigakan (${String(input.details?.pattern ?? "signature")}) pada ${input.method} ${input.path} dari IP ${input.sourceIp}.`,
      evidenceSeqs: [log.seq],
    };
    alerts.push(alert);
    writeAlertLog(alert);
  } else if (input.eventType === "VALIDATION_FAILED") {
    const key = `val:${input.sourceIp}`;
    const entries = pushAndCount(
      validationWindows,
      key,
      nowMs,
      config.validationBurstWindowMs,
      log.seq
    );
    if (entries.length >= config.validationBurstThreshold) {
      const alert: SecurityAlert = {
        alertId: `ALT-${log.seq}-R003B`,
        ruleId: "RULE-003",
        ruleName: "Validation Error Burst / Fuzzing Probe",
        severity: "MEDIUM",
        triggeredAt: log.timestamp,
        sourceIp: input.sourceIp,
        actor: input.actor,
        eventCount: entries.length,
        summary: `Terdeteksi ${entries.length} kegagalan validasi input beruntun dari IP ${input.sourceIp} dalam ${config.validationBurstWindowMs / 1000}s.`,
        evidenceSeqs: entries.map((e) => e.seq),
      };
      alerts.push(alert);
      writeAlertLog(alert);
    }
  }

  return { log, alerts };
}
