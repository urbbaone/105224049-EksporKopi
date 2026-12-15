import "dotenv/config";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const email = process.argv[2];

if (!email) {
  console.error("Penggunaan: npx tsx prisma/jadikan-admin.ts <email>");
  process.exit(1);
}

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.error("DATABASE_URL tidak ditemukan.");
  process.exit(1);
}

const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter } as never);

async function main() {
  const user = await prisma.user.update({
    where: { email },
    data: { role: "ADMIN" },
    select: { id: true, email: true, role: true },
  });
  console.log("Berhasil mengubah role menjadi ADMIN:", user);
}

main()
  .catch((err) => {
    console.error("Gagal mengubah role:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
