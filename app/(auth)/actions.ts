"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { isAPIError } from "better-auth/api";
import { z } from "zod";
import { auth } from "@/lib/auth";

export type ActionState = {
  error?: string;
} | null;

const SkemaDaftar = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter.").max(100),
  email: z.string().trim().email("Format email tidak valid."),
  password: z
    .string()
    .min(8, "Kata sandi minimal 8 karakter.")
    .max(128, "Kata sandi maksimal 128 karakter."),
});

const SkemaMasuk = SkemaDaftar.pick({
  email: true,
  password: true,
});

export async function daftar(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const parsed = SkemaDaftar.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Data pendaftaran tidak valid.",
    };
  }

  try {
    await auth.api.signUpEmail({
      body: {
        name: parsed.data.name,
        email: parsed.data.email,
        password: parsed.data.password,
      },
      headers: await headers(),
    });
  } catch (err) {
    if (isAPIError(err)) {
      return { error: err.message || "Gagal mendaftar. Coba lagi." };
    }
    return { error: "Terjadi kesalahan saat mendaftar." };
  }

  redirect("/dasbor");
}

export async function masuk(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const parsed = SkemaMasuk.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return { error: "Email atau kata sandi salah." };
  }

  try {
    await auth.api.signInEmail({
      body: {
        email: parsed.data.email,
        password: parsed.data.password,
      },
      headers: await headers(),
    });
  } catch (err) {
    if (isAPIError(err)) {
      return { error: "Email atau kata sandi salah." };
    }
    return { error: "Terjadi kesalahan saat masuk." };
  }

  redirect("/dasbor");
}

export async function keluar(): Promise<void> {
  await auth.api.signOut({
    headers: await headers(),
  });
  redirect("/masuk");
}
