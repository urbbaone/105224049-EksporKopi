"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { Button, Container, SectionHeading } from "@/src/components/ui";
import Alert from "@/src/components/Alert";
import Input from "@/src/components/Input";

export default function RegisterPage() {
  const router = useRouter();
  const params = useParams<{ lang: string }>();
  const lang = params?.lang ?? "id";

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await fetch("/api/v1/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password }),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => null);
        setError(body?.detail ?? "Pendaftaran gagal. Periksa kembali data Anda.");
        return;
      }

      router.push(`/${lang}/dashboard`);
      router.refresh();
    } catch {
      setError("Gagal menghubungi server pendaftaran.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="py-16 lg:py-24">
      <Container width="prose" className="max-w-md space-y-8">
        <SectionHeading
          as="h1"
          eyebrow="Registration"
          title="Daftar Akun Eksportir"
          lede="Buat akun baru untuk mengunggah dan memantau dokumen legalitas ekspor kopi Anda."
        />

        {error && (
          <Alert type="error" title="Pendaftaran Gagal" message={error} />
        )}

        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="space-y-5 rounded-card border border-line bg-card p-6"
        >
          <Input
            label="Nama Lengkap / Perusahaan"
            type="text"
            required
            autoComplete="name"
            placeholder="Koperasi Kopi Gayo"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Input
            label="Email"
            type="email"
            required
            autoComplete="email"
            placeholder="eksportir@nusantara-coffee.local"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Input
            label="Kata Sandi"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            placeholder="Minimal 8 karakter"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <Button type="submit" disabled={loading} className="w-full justify-center">
            {loading ? "Mendaftarkan..." : "Daftar"}
          </Button>
        </form>

        <p className="text-center text-sm text-ink-muted">
          Sudah memiliki akun?{" "}
          <Link
            href={`/${lang}/login`}
            className="font-medium text-cherry underline-offset-4 hover:underline"
          >
            Masuk di sini
          </Link>
        </p>
      </Container>
    </section>
  );
}
