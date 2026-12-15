"use client";

import { useActionState } from "react";
import Link from "next/link";
import { masuk, type ActionState } from "../actions";

export function FormMasuk() {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    masuk,
    null
  );

  return (
    <form action={formAction} className="space-y-4">
      {state?.error && (
        <div
          role="alert"
          className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          {state.error}
        </div>
      )}

      <div>
        <label htmlFor="email" className="block text-sm font-medium mb-1">
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          required
          autoComplete="email"
          className="w-full rounded-md border px-3 py-2 text-sm"
          placeholder="nama@contoh.test"
        />
      </div>

      <div>
        <label htmlFor="password" className="block text-sm font-medium mb-1">
          Kata Sandi
        </label>
        <input
          id="password"
          name="password"
          type="password"
          required
          autoComplete="current-password"
          className="w-full rounded-md border px-3 py-2 text-sm"
          placeholder="Minimal 8 karakter"
        />
      </div>

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-md bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800 disabled:opacity-50"
      >
        {pending ? "Memproses..." : "Masuk"}
      </button>

      <p className="text-center text-sm text-neutral-600">
        Belum punya akun?{" "}
        <Link href="/daftar" className="font-medium underline">
          Daftar di sini
        </Link>
      </p>
    </form>
  );
}
