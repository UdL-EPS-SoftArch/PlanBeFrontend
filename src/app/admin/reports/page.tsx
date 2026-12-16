import type { Metadata } from "next";
import Link from "next/link";
import { Flag } from "lucide-react";
import { ReportService, type ReportPage } from "@/api/reportApi";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { PageContainer } from "@/components/common/PageContainer";
import { PageHeader } from "@/components/common/PageHeader";
import { ReportTable } from "@/components/moderation/ReportTable";
import { Button } from "@/components/ui/button";
import { serverAuthProvider } from "@/lib/serverAuthProvider";
import { getErrorMessage } from "@/lib/errors";
import { requireUser } from "@/lib/session";
import { cn } from "@/lib/utils";
import { isReportStatus, REPORT_STATUSES, type ReportStatus } from "@/types/report";

export const metadata: Metadata = { title: "Moderación" };

const PAGE_SIZE = 20;

type SearchParams = Record<string, string | string[] | undefined>;

const TAB_LABELS: Record<ReportStatus, string> = {
    OPEN: "Abiertos",
    RESOLVED: "Resueltos",
    DISMISSED: "Descartados",
};

const EMPTY_TEXT: Record<ReportStatus, { title: string; description: string }> = {
    OPEN: { title: "No hay reportes abiertos", description: "Cuando alguien reporte un usuario, una quedada o una valoración, aparecerá aquí." },
    RESOLVED: { title: "No hay reportes resueltos", description: "Los reportes que marques como resueltos aparecerán aquí." },
    DISMISSED: { title: "No hay reportes descartados", description: "Los reportes que descartes aparecerán aquí." },
};

function first(value: string | string[] | undefined): string {
    return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

function href(status: ReportStatus, page = 0): string {
    const params = new URLSearchParams({ status });
    if (page > 0) params.set("page", String(page));
    return `/admin/reports?${params.toString()}`;
}

/** `/admin/reports`: moderation panel, only for `ROLE_ADMIN` (RF-11). */
export default async function AdminReportsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
    await requireUser("/admin/reports", ["ROLE_ADMIN"]);
    const query = await searchParams;
    const requested = first(query.status);
    const status: ReportStatus = isReportStatus(requested) ? requested : "OPEN";
    const page = Math.max(0, Number.parseInt(first(query.page), 10) || 0);

    let result: ReportPage | undefined;
    let error: string | undefined;
    try {
        result = await new ReportService(serverAuthProvider).findByStatus(status, page, PAGE_SIZE);
    } catch (caught) {
        error = getErrorMessage(caught);
    }
    const totalPages = result?.page?.totalPages ?? 1;

    return (
        <PageContainer width="wide">
            <PageHeader
                title="Moderación"
                description="Reportes de usuarios, quedadas y valoraciones. Revísalos y márcalos como resueltos o descartados."
                testId="moderation-heading"
            />

            <nav role="tablist" aria-label="Estado de los reportes" className="mb-6 flex w-fit gap-1 rounded-lg bg-muted p-1">
                {REPORT_STATUSES.map(id => (
                    <Link
                        key={id}
                        role="tab"
                        aria-selected={status === id}
                        href={href(id)}
                        data-testid={`report-tab-${id}`}
                        className={cn(
                            "inline-flex items-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition-colors",
                            status === id ? "bg-background text-foreground shadow-sm" : "text-ink-soft hover:text-foreground",
                        )}
                    >
                        {TAB_LABELS[id]}
                        {status === id && result?.page && (
                            <span className="rounded-full bg-muted px-2 py-0.5 text-xs tabular-nums" data-testid="report-total">
                                {result.page.totalElements}
                            </span>
                        )}
                    </Link>
                ))}
            </nav>

            <section role="tabpanel" aria-label={`Reportes ${TAB_LABELS[status].toLowerCase()}`}>
                {error || !result ? (
                    <ErrorState
                        title="No hemos podido cargar los reportes"
                        message={error ?? "Inténtalo de nuevo."}
                        action={<Button asChild variant="outline"><Link href={href(status, page)}>Reintentar</Link></Button>}
                    />
                ) : result.items.length === 0 ? (
                    <EmptyState icon={<Flag />} {...EMPTY_TEXT[status]} />
                ) : (
                    <>
                        <ReportTable reports={result.items} />
                        {totalPages > 1 && (
                            <div className="mt-6 flex items-center justify-between gap-3 text-sm">
                                {page > 0
                                    ? <Button asChild variant="outline" size="sm"><Link href={href(status, page - 1)}>Anterior</Link></Button>
                                    : <span />}
                                <span className="text-ink-soft">Página {page + 1} de {totalPages}</span>
                                {page + 1 < totalPages
                                    ? <Button asChild variant="outline" size="sm"><Link href={href(status, page + 1)}>Siguiente</Link></Button>
                                    : <span />}
                            </div>
                        )}
                    </>
                )}
            </section>
        </PageContainer>
    );
}
