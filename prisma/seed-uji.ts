import { PrismaPg } from "@prisma/adapter-pg";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { PrismaClient } from "../src/generated/prisma/client";

function pastikanDbUji(): string {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("Seed uji: DATABASE_URL tidak tersedia.");
  }

  let dbName = "";
  try {
    dbName = new URL(url).pathname.replace(/^\/+/, "");
  } catch {
    throw new Error("Seed uji: format DATABASE_URL tidak valid.");
  }

  if (!dbName.includes("_uji")) {
    throw new Error(
      "Seed uji ditolak: nama basis data pada DATABASE_URL wajib memuat '_uji'."
    );
  }

  return url;
}

async function main() {
  const connectionString = pastikanDbUji();
  const sandi = process.env.SANDI_UJI;
  if (!sandi) {
    throw new Error("Seed uji: variabel SANDI_UJI belum diatur di .env.test.");
  }

  const adapter = new PrismaPg({ connectionString });
  const prisma = new PrismaClient({ adapter } as never);

  const auth = betterAuth({
    database: prismaAdapter(prisma, {
      provider: "postgresql",
    }),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
      maxPasswordLength: 128,
    },
    user: {
      additionalFields: {
        role: {
          type: ["EXPORTER", "VERIFIER", "ADMIN"],
          defaultValue: "EXPORTER",
          required: false,
          input: false,
        },
      },
    },
  });

  try {
    // Bersihkan data uji sebelumnya secara aman
    await prisma.document.deleteMany();
    await prisma.cryptoKey.deleteMany();
    await prisma.session.deleteMany();
    await prisma.account.deleteMany();
    await prisma.verification.deleteMany();
    await prisma.user.deleteMany();

    const p1 = await auth.api.signUpEmail({
      body: {
        name: "Pengguna Satu",
        email: "pengguna1@uji.local",
        password: sandi,
      },
    });

    const p2 = await auth.api.signUpEmail({
      body: {
        name: "Pengguna Dua",
        email: "pengguna2@uji.local",
        password: sandi,
      },
    });

    const adm = await auth.api.signUpEmail({
      body: {
        name: "Admin Uji",
        email: "admin@uji.local",
        password: sandi,
      },
    });

    await prisma.user.update({
      where: { id: adm.user.id },
      data: { role: "ADMIN" },
    });

    await prisma.document.create({
      data: {
        id: "9001",
        title: "Sertifikat Ekspor Kopi Gayo 9001",
        type: "Certificate",
        origin: "Aceh Gayo",
        grade: "Grade 1",
        uploader: "Pengguna Satu",
        notes: "Item uji milik pengguna1",
        sizeKB: 120,
        pemilikId: p1.user.id,
        ownerId: p1.user.id,
      },
    });

    await prisma.document.create({
      data: {
        id: "9002",
        title: "Invoice Rahasia Toraja 9002",
        type: "Invoice",
        origin: "Toraja",
        grade: "Grade 2",
        uploader: "Pengguna Dua",
        notes: "Item uji milik pengguna2",
        sizeKB: 240,
        pemilikId: p2.user.id,
        ownerId: p2.user.id,
      },
    });

    console.log(
      "Seed uji selesai: 3 akun (pengguna1, pengguna2, admin) dan 2 item (9001, 9002)."
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error("Seed uji gagal:", err);
  process.exit(1);
});
