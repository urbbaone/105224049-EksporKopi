import "server-only";

import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import type { Pengguna, Peran } from "@/lib/otorisasi";

export const ambilSesi = cache(async () => {
  const sesi = await auth.api.getSession({
    headers: await headers(),
  });

  if (!sesi) {
    return null;
  }

  const rawRole = (sesi.user as { role?: string }).role;
  const peran: Peran = rawRole === "ADMIN" ? "ADMIN" : "PENGGUNA";

  const pengguna: Pengguna = {
    id: sesi.user.id,
    peran,
  };

  return {
    sesi,
    user: sesi.user,
    pengguna,
  };
});

export async function sesiWajib() {
  const hasil = await ambilSesi();
  if (!hasil) {
    redirect("/masuk");
  }
  return hasil;
}
