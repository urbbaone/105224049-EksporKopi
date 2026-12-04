export default function MemuatKatalog() {
  return (
    <main aria-busy="true" className="space-y-8">
      <p className="sr-only">Memuat katalog…</p>

      <div className="space-y-2 animate-pulse">
        <div className="h-9 w-72 rounded-lg bg-[#e8ddd0]/70" />
        <div className="h-4 w-full max-w-xl rounded bg-[#e8ddd0]/60" />
        <div className="h-3 w-48 rounded bg-[#e8ddd0]/50" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 animate-pulse">
        {Array.from({ length: 6 }).map((_, index) => (
          <div
            key={index}
            className="h-44 rounded-xl border border-[#e8ddd0] bg-white p-4 shadow-sm space-y-3"
          >
            <div className="h-3 w-20 rounded bg-[#e8ddd0]/70" />
            <div className="h-5 w-3/4 rounded bg-[#e8ddd0]/80" />
            <div className="h-3 w-full rounded bg-[#e8ddd0]/60" />
            <div className="h-3 w-2/3 rounded bg-[#e8ddd0]/50" />
          </div>
        ))}
      </div>
    </main>
  );
}
