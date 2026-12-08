"use client";
import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import Modal from "@/src/components/Modal";
import { Container, SectionHeading, StatusPill, Button, buttonClass, cn } from "@/src/components/ui";
import Link from "next/link";

// Tipe dokumen dari database (sesuai model Prisma)
interface DbDocument {
  id: string;
  title: string;
  type: "Certificate" | "Invoice" | "Phytosanitary" | "ICO Certificate" | "Bill of Lading";
  status: "Verified" | "Pending" | "Rejected";
  origin: string;
  grade: string;
  uploader: string;
  notes?: string | null;
  sizeKB: number;
  createdAt: string;
}

type FilterStatus = "All" | "Verified" | "Pending" | "Rejected";
type FilterType = "All" | DbDocument["type"];

const docTypeOptions: DbDocument["type"][] = [
  "Certificate", "Invoice", "Phytosanitary", "ICO Certificate", "Bill of Lading"
];

export default function DocumentsPage() {
  const router = useRouter();
  const params = useParams<{ lang: string }>();
  const lang = params?.lang ?? "id";

  const [documents, setDocuments] = useState<DbDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<FilterStatus>("All");
  const [typeFilter, setTypeFilter] = useState<FilterType>("All");
  const [selectedDoc, setSelectedDoc] = useState<DbDocument | null>(null);

  // Ambil dokumen dari API v1 (PostgreSQL via Prisma, terproteksi sesi & kepemilikan)
  useEffect(() => {
    fetch("/api/v1/documents?limit=50")
      .then(async (res) => {
        if (res.status === 401) {
          router.push(`/${lang}/login?next=/${lang}/documents`);
          return null;
        }
        const json = await res.json();
        if (!res.ok) {
          setErrorMsg(json?.detail ?? "Gagal memuat dokumen.");
          return null;
        }
        return json;
      })
      .then((json) => {
        if (json?.data) setDocuments(json.data);
      })
      .catch(() => setErrorMsg("Terjadi kesalahan jaringan saat memuat dokumen."))
      .finally(() => setLoading(false));
  }, [lang, router]);

  // Hapus dokumen (mengembalikan 403 Problem Details bila bukan pemilik/admin)
  const handleDelete = async (id: string) => {
    if (!confirm("Yakin ingin menghapus dokumen ini?")) return;
    const res = await fetch(`/api/v1/documents/${id}`, { method: "DELETE" });
    if (res.ok) {
      setDocuments((prev) => prev.filter((d) => d.id !== id));
      setSelectedDoc(null);
    } else {
      const json = await res.json().catch(() => null);
      setErrorMsg(json?.detail ?? "Anda tidak memiliki izin untuk menghapus dokumen ini.");
    }
  };

  const filtered = documents.filter((doc) => {
    const statusMatch = statusFilter === "All" || doc.status === statusFilter;
    const typeMatch = typeFilter === "All" || doc.type === typeFilter;
    return statusMatch && typeMatch;
  });

  return (
    <>
      {/* Header */}
      <section className="border-b border-line">
        <Container width="wide" className="py-14 lg:py-20 flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <SectionHeading
            as="h1"
            eyebrow="Document repository"
            title="Export documents"
            lede={loading ? "Loading documents…" : `${documents.length} documents · ${documents.filter(d => d.status === "Verified").length} verified`}
          />
          <Link
            href="/upload"
            className={cn(buttonClass(), "self-start sm:self-auto")}
          >
            Upload document
          </Link>
        </Container>
      </section>

      <section className="py-12 lg:py-16">
        <Container width="wide" className="space-y-8">
          {errorMsg && (
            <div role="alert" className="rounded-card border border-cherry/40 bg-cherry/5 px-4 py-3 text-sm text-cherry-deep">
              {errorMsg}
            </div>
          )}
          {/* Filters */}
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="space-y-4">
              {/* Status filter */}
              <fieldset>
                <legend className="mb-2 text-xs font-medium text-ink-muted">Status</legend>
                <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by status">
                  {(["All", "Verified", "Pending", "Rejected"] as FilterStatus[]).map((s) => {
                    const active = statusFilter === s;
                    return (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setStatusFilter(s)}
                        aria-pressed={active}
                        className={cn(
                          "inline-flex min-h-10 items-center rounded-full border px-4 text-sm transition-colors",
                          active
                            ? "border-ink bg-ink text-paper"
                            : "border-line text-ink-soft hover:border-ink hover:text-ink",
                        )}
                      >
                        {s}
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              {/* Type filter */}
              <fieldset>
                <legend className="mb-2 text-xs font-medium text-ink-muted">Document type</legend>
                <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by document type">
                  {(["All", ...docTypeOptions] as FilterType[]).map((t) => {
                    const active = typeFilter === t;
                    return (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setTypeFilter(t)}
                        aria-pressed={active}
                        className={cn(
                          "inline-flex min-h-10 items-center rounded-full border px-4 text-sm transition-colors",
                          active
                            ? "border-ink bg-ink text-paper"
                            : "border-line text-ink-soft hover:border-ink hover:text-ink",
                        )}
                      >
                        {t}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            </div>

            {/* Results count */}
            <p className="text-sm text-ink-muted tabular" aria-live="polite">
              {loading
                ? "Loading from database…"
                : `${filtered.length} of ${documents.length} documents`}
            </p>
          </div>

          {/* Document list */}
          <section aria-label="Document list">
            {filtered.length === 0 ? (
              <div className="rounded-card border border-line bg-card p-12 text-center">
                <p className="font-serif text-2xl font-medium text-ink">No documents found</p>
                <p className="mt-2 text-sm text-ink-soft">Try adjusting your status or document type filters.</p>
              </div>
            ) : (
              <>
                {/* Mobile cards */}
                <ul className="grid gap-3 md:hidden">
                  {filtered.map((doc) => (
                    <li key={doc.id} className="rounded-card border border-line bg-card p-5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-serif text-lg font-medium text-ink leading-snug">{doc.title}</p>
                          <p className="mt-1 text-xs text-ink-muted tabular">
                            {doc.type} · {doc.origin}
                          </p>
                        </div>
                        <StatusPill status={doc.status} />
                      </div>
                      <div className="mt-4 flex items-center justify-between border-t border-line pt-3 text-xs text-ink-muted">
                        <span className="tabular">
                          {new Date(doc.createdAt).toLocaleDateString("en-GB")} · {doc.sizeKB} KB
                        </span>
                        <button
                          type="button"
                          onClick={() => setSelectedDoc(doc)}
                          className="font-medium text-cherry hover:text-cherry-deep"
                        >
                          View detail
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>

                {/* Desktop table */}
                <div className="hidden overflow-hidden rounded-card border border-line bg-card md:block">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-line bg-paper-deep/60 text-ink-soft">
                      <tr>
                        <th scope="col" className="px-5 py-3.5 font-medium">Document</th>
                        <th scope="col" className="px-5 py-3.5 font-medium">Type</th>
                        <th scope="col" className="px-5 py-3.5 font-medium">Origin</th>
                        <th scope="col" className="px-5 py-3.5 font-medium">Status</th>
                        <th scope="col" className="px-5 py-3.5 font-medium text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {filtered.map((doc) => (
                        <tr key={doc.id} className="transition-colors hover:bg-paper-deep/30">
                          <td className="px-5 py-4">
                            <p className="font-medium text-ink leading-snug">{doc.title}</p>
                            <p className="mt-0.5 text-xs text-ink-muted tabular">
                              {doc.id} · {new Date(doc.createdAt).toLocaleDateString("en-GB")} · {doc.sizeKB} KB
                            </p>
                          </td>
                          <td className="px-5 py-4 text-ink-soft">{doc.type}</td>
                          <td className="px-5 py-4 text-ink-soft">{doc.origin}</td>
                          <td className="px-5 py-4">
                            <StatusPill status={doc.status} />
                          </td>
                          <td className="px-5 py-4 text-right">
                            <button
                              type="button"
                              onClick={() => setSelectedDoc(doc)}
                              className="inline-flex min-h-9 items-center rounded-full px-3.5 text-sm font-medium text-cherry transition-colors hover:bg-paper-deep hover:text-cherry-deep"
                            >
                              Detail
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>
        </Container>
      </section>

      {/* Detail Modal */}
      <Modal
        isOpen={!!selectedDoc}
        onClose={() => setSelectedDoc(null)}
        title="Document detail"
      >
        {selectedDoc && (
          <dl className="space-y-3 text-sm">
            {[
              ["ID", selectedDoc.id],
              ["Title", selectedDoc.title],
              ["Type", selectedDoc.type],
              ["Status", selectedDoc.status],
              ["Origin", selectedDoc.origin],
              ["Grade", selectedDoc.grade],
              ["Uploaded", new Date(selectedDoc.createdAt).toLocaleDateString("en-GB")],
              ["Size", `${selectedDoc.sizeKB} KB`],
              ["Uploader", selectedDoc.uploader],
              ["Notes", selectedDoc.notes ?? "—"],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 border-b border-line pb-2.5 last:border-0">
                <dt className="text-ink-muted">{k}</dt>
                <dd className="text-right font-medium text-ink tabular">{v}</dd>
              </div>
            ))}
            <div className="flex justify-end gap-2 pt-3">
              <Button
                variant="secondary"
                onClick={() => handleDelete(selectedDoc.id)}
              >
                Delete document
              </Button>
            </div>
          </dl>
        )}
      </Modal>
    </>
  );
}
