"use client";

import { Suspense, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Button, Container, SectionHeading } from "@/src/components/ui";
import Alert from "@/src/components/Alert";
import Input from "@/src/components/Input";

function LoginForm() {
  const router = useRouter();
  const params = useParams<{ lang: string }>();
  const searchParams = useSearchParams();
  const lang = params?.lang ?? "id";
  const nextPath = searchParams.get("next") ?? `/${lang}/dashboard`;

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await fetch("/api/v1/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => null);
        setError(body?.detail ?? "Email atau kata sandi tidak valid.");
        return;
      }

      const safeNext = nextPath.startsWith("/") && !nextPath.startsWith("//")
        ? nextPath
        : `/${lang}/dashboard`;
      router.push(safeNext);
      router.refresh();
    } catch {
      setError("Gagal menghubungi server autentikasi.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="py-16 lg:py-24">
      <Container width="prose" className="max-w-md space-y-8">
        <SectionHeading
          as="h1"
          eyebrow="Authentication"
          title="Masuk ke Platform"
          lede="Akses dashboard operasional, pengelolaan dokumen ekspor, dan verifikasi QC."
        />

        {error && (
          <Alert type="error" title="Gagal Masuk" message={error} />
        )}

        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="space-y-5 rounded-card border border-line bg-card p-6"
        >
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
            autoComplete="current-password"
            placeholder="Minimal 8 karakter"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <Button type="submit" disabled={loading} className="w-full justify-center">
            {loading ? "Memverifikasi..." : "Masuk"}
          </Button>
        </form>

        <p className="text-center text-sm text-ink-muted">
          Belum memiliki akun eksportir?{" "}
          <Link
            href={`/${lang}/register`}
            className="font-medium text-cherry underline-offset-4 hover:underline"
          >
            Daftar di sini
          </Link>
        </p>
      </Container>
    </section>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}
