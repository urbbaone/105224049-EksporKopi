import { keluar } from "@/app/(auth)/actions";

export function TombolKeluar() {
  return (
    <form action={keluar}>
      <button
        type="submit"
        className="rounded-md border px-3 py-1.5 text-sm font-medium hover:bg-neutral-100"
      >
        Keluar
      </button>
    </form>
  );
}
