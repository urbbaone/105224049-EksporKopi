import { Suspense } from "react";
import { redirect } from "next/navigation";
import { dashboardStats, mockDocuments, mockCoffees } from "@/src/lib/mockData";
import { StatCard } from "@/src/components/Card";
import { Container, Icon, SectionHeading, StatusPill, type IconName } from "@/src/components/ui";
import { WeatherWidget } from "@/src/components/WeatherWidget";
import { AuthStatusBar } from "@/src/components/AuthStatusBar";
import { getCurrentUser } from "@/src/lib/auth/session";
import Link from "next/link";

const statIcons: Record<string, IconName> = {
  "Total Documents": "folder",
  "Verified": "check",
  "Pending Review": "clock",
  "Coffee Varieties": "bean",
};

async function AuthenticatedSessionBanner({ lang }: { lang: string }) {
  const user = await getCurrentUser();
  if (!user) {
    redirect(`/${lang}/login`);
  }
  return <AuthStatusBar name={user.name} email={user.email} role={user.role} lang={lang} />;
}

export default async function DashboardPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  const recentDocs = mockDocuments.slice(0, 4);

  return (
    <>
      {/* Header */}
      <section className="border-b border-line">
        <Container width="wide" className="py-14 lg:py-20">
          <SectionHeading
            as="h1"
            eyebrow="Platform overview"
            title="Dashboard"
            lede="Nusantara Coffee Export · Operations overview"
          />
        </Container>
      </section>

      <section className="py-12 lg:py-16">
        <Container width="wide" className="space-y-12">
          {/* Session & Role Status (di dalam Suspense untuk Cache Components) */}
          <Suspense fallback={<div className="h-14 animate-pulse rounded-card border border-line bg-card" />}>
            <AuthenticatedSessionBanner lang={lang} />
          </Suspense>

          {/* External Weather Integration */}
          <WeatherWidget />
          {/* Stats Grid */}
          <section aria-labelledby="stats-heading">
            <h2 id="stats-heading" className="sr-only">Summary Statistics</h2>
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              {dashboardStats.map((stat) => (
                <StatCard
                  key={stat.label}
                  label={stat.label}
                  value={stat.value}
                  change={stat.change}
                  positive={stat.positive}
                  icon={<Icon name={statIcons[stat.label] ?? "folder"} className="h-4 w-4" />}
                />
              ))}
            </div>
          </section>

          {/* Two-column grid */}
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Recent Documents */}
            <section aria-labelledby="recent-docs-heading">
              <div className="mb-4 flex items-center justify-between">
                <h2 id="recent-docs-heading" className="font-serif text-2xl font-medium tracking-tight text-ink">
                  Recent documents
                </h2>
                <Link
                  href="/documents"
                  className="inline-flex items-center gap-1 text-sm font-medium text-cherry transition-colors hover:text-cherry-deep"
                >
                  View all <Icon name="arrowRight" className="h-3.5 w-3.5" />
                </Link>
              </div>
              <div className="overflow-hidden rounded-card border border-line bg-card">
                <ul role="list" className="divide-y divide-line">
                  {recentDocs.map((doc) => (
                    <li key={doc.id} className="flex items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-paper-deep/30">
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium text-ink">{doc.title}</p>
                        <p className="mt-0.5 text-xs text-ink-muted tabular">{doc.type} · {doc.uploadedAt}</p>
                      </div>
                      <StatusPill status={doc.status} />
                    </li>
                  ))}
                </ul>
              </div>
            </section>

            {/* Coffee Lots */}
            <section aria-labelledby="coffee-lots-heading">
              <div className="mb-4 flex items-center justify-between">
                <h2 id="coffee-lots-heading" className="font-serif text-2xl font-medium tracking-tight text-ink">
                  Active coffee lots
                </h2>
                <span className="text-xs text-ink-muted">Mock data</span>
              </div>
              <div className="overflow-hidden rounded-card border border-line bg-card">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-line bg-paper-deep/60 text-ink-soft">
                    <tr>
                      <th scope="col" className="px-5 py-3.5 font-medium">Variety</th>
                      <th scope="col" className="px-5 py-3.5 font-medium">SCA</th>
                      <th scope="col" className="px-5 py-3.5 text-right font-medium">Stock (kg)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {mockCoffees.map((c) => (
                      <tr key={c.id} className="transition-colors hover:bg-paper-deep/30">
                        <td className="px-5 py-3.5">
                          <p className="font-medium text-ink">{c.name}</p>
                          <p className="text-xs text-ink-muted">{c.region}</p>
                        </td>
                        <td className="px-5 py-3.5">
                          <span className="font-medium text-cherry tabular">{c.scaScore}+</span>
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <span className="text-ink tabular">
                            {c.stockKg.toLocaleString()}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>

          {/* Quick Actions */}
          <section aria-labelledby="quick-actions-heading">
            <h2 id="quick-actions-heading" className="mb-4 font-serif text-2xl font-medium tracking-tight text-ink">
              Quick actions
            </h2>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              {([
                { href: "/upload", icon: "upload", label: "Upload document", desc: "Add new export doc", active: true },
                { href: "/documents", icon: "fileText", label: "View documents", desc: "Browse all files", active: true },
                { href: null, icon: "lock", label: "Encrypt file", desc: "Coming in M2", active: false },
                { href: null, icon: "pen", label: "Sign document", desc: "Coming in M2", active: false },
              ] as const).map((action) =>
                action.href ? (
                  <Link
                    key={action.label}
                    href={action.href}
                    className="group rounded-card border border-line bg-card p-5 transition-colors hover:border-ink"
                  >
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-paper-deep text-ink transition-colors group-hover:bg-ink group-hover:text-paper">
                      <Icon name={action.icon} className="h-4 w-4" />
                    </span>
                    <p className="mt-4 font-serif text-lg font-medium text-ink transition-colors group-hover:text-cherry">
                      {action.label}
                    </p>
                    <p className="mt-1 text-xs text-ink-soft">{action.desc}</p>
                  </Link>
                ) : (
                  <div
                    key={action.label}
                    aria-disabled="true"
                    className="rounded-card border border-line bg-card/60 p-5 opacity-70"
                  >
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-paper-deep text-ink-muted">
                      <Icon name={action.icon} className="h-4 w-4" />
                    </span>
                    <p className="mt-4 font-serif text-lg font-medium text-ink">{action.label}</p>
                    <p className="mt-1 text-xs text-ink-muted">{action.desc}</p>
                  </div>
                ),
              )}
            </div>
          </section>
        </Container>
      </section>
    </>
  );
}
