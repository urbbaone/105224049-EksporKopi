import { ambilCuaca } from "@/lib/eksternal/cuaca";

export default async function KartuCuaca() {
  const cuaca = await ambilCuaca();

  if (!cuaca) {
    return (
      <p
        role="status"
        className="mt-2 rounded-lg border border-amber-400 bg-amber-50 px-3 py-2 text-xs text-amber-900"
      >
        Data suhu kampus belum tersedia. Katalog tetap dapat digunakan.
      </p>
    );
  }

  const jamMenit = cuaca.waktu.slice(11, 16);

  return (
    <p className="mt-2 rounded-lg border border-[#e8ddd0] bg-white px-3 py-2 text-xs text-[#2c1810]">
      Suhu di sekitar kampus:{" "}
      <span className="font-semibold">{cuaca.suhuC} °C</span> (data pukul{" "}
      {jamMenit} WIB, sumber Open-Meteo)
    </p>
  );
}
