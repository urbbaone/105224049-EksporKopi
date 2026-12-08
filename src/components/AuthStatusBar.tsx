"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/src/components/ui";

interface AuthStatusBarProps {
  name: string;
  email: string;
  role: "EXPORTER" | "VERIFIER" | "ADMIN";
  lang: string;
}

export function AuthStatusBar({ name, email, role, lang }: AuthStatusBarProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const handleLogout = async () => {
    setLoading(true);
    try {
      await fetch("/api/v1/auth/logout", { method: "POST" });
      router.push(`/${lang}/login`);
      router.refresh();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-card border border-line bg-card px-5 py-3">
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <span className="font-medium text-ink">{name}</span>
        <span className="text-ink-muted">({email})</span>
        <span className="rounded-full bg-paper-deep px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wide text-ink">
          {role}
        </span>
      </div>
      <Button
        type="button"
        variant="secondary"
        disabled={loading}
        onClick={() => void handleLogout()}
      >
        {loading ? "Keluar..." : "Keluar"}
      </Button>
    </div>
  );
}
