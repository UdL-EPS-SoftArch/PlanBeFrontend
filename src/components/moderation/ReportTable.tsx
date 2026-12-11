"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, X } from "lucide-react";
import { toast } from "sonner";
import { ReportService } from "@/api/reportApi";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { clientAuthProvider } from "@/lib/authProvider";
import { getErrorMessage } from "@/lib/errors";
import { reportStatusLabel, reportTargetKindLabel, type ReportView } from "@/types/report";

const STATUS_VARIANTS: Record<string, "warning" | "success" | "muted"> = {
    OPEN: "warning",
    RESOLVED: "success",
    DISMISSED: "muted",
};

function formatDate(iso: string | undefined): string {
    if (!iso) return "—";
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return "—";
    return date.toLocaleString("es-ES", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Europe/Madrid",
    });
}

/**
 * ADMIN moderation table (RF-11): who reported what, why and when. Open reports can be marked
 * resolved or dismissed (`PATCH /reports/{id}`); the server-rendered list is refreshed afterwards.
 */
export function ReportTable({ reports }: { reports: ReportView[] }) {
    const router = useRouter();
    const [busyId, setBusyId] = useState<number | null>(null);

    async function setStatus(report: ReportView, status: "RESOLVED" | "DISMISSED") {
        setBusyId(report.id);
        try {
            await new ReportService(clientAuthProvider()).updateStatus(report.id, status);
            toast.success(status === "RESOLVED" ? "Reporte marcado como resuelto" : "Reporte descartado");
            router.refresh();
        } catch (error) {
            toast.error(getErrorMessage(error));
        } finally {
            setBusyId(null);
        }
    }

    return (
        <div className="overflow-x-auto rounded-xl border bg-card">
            <Table data-testid="report-table">
                <TableHeader>
                    <TableRow>
                        <TableHead>Reportado por</TableHead>
                        <TableHead>Contenido</TableHead>
                        <TableHead>Motivo</TableHead>
                        <TableHead>Fecha</TableHead>
                        <TableHead>Estado</TableHead>
                        <TableHead className="text-right">Acciones</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {reports.map(report => (
                        <TableRow key={report.id} data-testid="report-row">
                            <TableCell data-testid="report-reporter">
                                {report.reporterUsername
                                    ? <Link href={`/users/${report.reporterUsername}`} className="font-medium underline-offset-4 hover:underline">@{report.reporterUsername}</Link>
                                    : "—"}
                            </TableCell>
                            <TableCell data-testid="report-target">
                                <span className="block text-xs uppercase tracking-[0.06em] text-ink-soft">
                                    {reportTargetKindLabel(report.target.kind)}
                                </span>
                                {report.target.href
                                    ? <Link href={report.target.href} data-testid="report-target-link" className="font-medium text-primary underline-offset-4 hover:underline">{report.target.label}</Link>
                                    : <span>{report.target.label}</span>}
                            </TableCell>
                            <TableCell data-testid="report-reason" className="max-w-xs whitespace-pre-line break-words">
                                {report.reason}
                            </TableCell>
                            <TableCell className="whitespace-nowrap text-sm text-ink-soft">
                                {report.created ? <time dateTime={report.created}>{formatDate(report.created)}</time> : "—"}
                            </TableCell>
                            <TableCell>
                                <Badge variant={STATUS_VARIANTS[report.status] ?? "muted"} data-testid="report-status">
                                    {reportStatusLabel(report.status)}
                                </Badge>
                            </TableCell>
                            <TableCell className="text-right">
                                {report.status === "OPEN" ? (
                                    <div className="flex justify-end gap-2">
                                        <Button
                                            size="sm"
                                            data-testid="resolve-report"
                                            disabled={busyId !== null}
                                            onClick={() => void setStatus(report, "RESOLVED")}
                                        >
                                            <Check aria-hidden="true" /> Resolver
                                        </Button>
                                        <Button
                                            size="sm"
                                            variant="outline"
                                            data-testid="dismiss-report"
                                            disabled={busyId !== null}
                                            onClick={() => void setStatus(report, "DISMISSED")}
                                        >
                                            <X aria-hidden="true" /> Descartar
                                        </Button>
                                    </div>
                                ) : (
                                    <span className="text-sm text-ink-soft">—</span>
                                )}
                            </TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        </div>
    );
}
