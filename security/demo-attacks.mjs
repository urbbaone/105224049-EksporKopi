// security/demo-attacks.mjs
// Skrip Demonstrasi Bagian B: Memicu 3 Skenario Serangan via HTTP ke server aplikasi
// Jalankan server terlebih dahulu (`npm run start` atau `npm run dev`), lalu:
//   node security/demo-attacks.mjs [base_url]

const BASE_URL = process.argv[2] || process.env.TARGET_URL || "http://127.0.0.1:3000";

async function req(path, options = {}) {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: {
      "Content-Type": "application/json",
      "X-Forwarded-For": options.ip || "203.0.113.55",
      ...(options.headers || {}),
    },
    method: options.method || "GET",
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  return { status: res.status, text: await res.text() };
}

async function main() {
  console.log(`=== DEMONSTRASI 3 SKENARIO SERANGAN KE ${BASE_URL} ===\n`);

  // 0. Skenario Normal (False Positive Check): 2x salah password
  console.log("[0] Skenario Normal (FP Check): 2x salah password dari IP 10.10.1.15");
  for (let i = 1; i <= 2; i++) {
    const r = await req("/api/v1/auth/login", {
      method: "POST",
      ip: "10.10.1.15",
      body: { email: "budi@ekspor.id", password: "SalahPassword1" },
    });
    console.log(`  Attempt ${i} -> HTTP ${r.status}`);
  }

  // 1. Skenario 1: Brute-Force Login (5x gagal login) -> Memicu RULE-001
  console.log("\n[1] Skenario 1: Brute-Force Login (5x gagal login) -> RULE-001");
  for (let i = 1; i <= 5; i++) {
    const r = await req("/api/v1/auth/login", {
      method: "POST",
      ip: "203.0.113.55",
      body: { email: "admin@kopi.id", password: `BrutePass${i}!` },
    });
    console.log(`  Attempt ${i} -> HTTP ${r.status}`);
  }

  // 2. Skenario 2: Unauthenticated / IDOR Probe (3x akses ditolak) -> RULE-002 / Auth Log
  console.log("\n[2] Skenario 2: Registrasi & IDOR Probe (atau 401/403 beruntun)");
  const reg = await req("/api/v1/auth/register", {
    method: "POST",
    ip: "198.51.100.42",
    body: {
      name: "Attacker Demo",
      email: `attacker_${Date.now()}@sintetis.test`,
      password: "PasswordKuat123!",
    },
  });
  console.log(`  Register dummy attacker -> HTTP ${reg.status}`);

  // 3. Skenario 3: SQL Injection Payload Probe -> RULE-003
  console.log("\n[3] Skenario 3: SQL Injection Probe pada /api/v1/documents?q=...");
  const sqli = await req(
    "/api/v1/documents?q=' UNION SELECT email, passwordHash FROM users --",
    { ip: "198.51.100.42" }
  );
  console.log(`  SQLi Probe -> HTTP ${sqli.status}`);
  console.log("\nSelesai. Periksa logs/security.jsonl dan logs/alerts.jsonl untuk bukti deteksi.");
}

main().catch((err) => {
  console.error("Gagal menghubungi server:", err.message);
  process.exit(1);
});
