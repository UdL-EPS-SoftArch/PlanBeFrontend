import { Resource } from "halfred";

/**
 * Report statuses seeded by the backend (`ReportStatus` catalog, RF-11). Reports are created `OPEN`
 * and only an ADMIN moves them to `RESOLVED` or `DISMISSED`.
 */
export const REPORT_STATUSES = ["OPEN", "RESOLVED", "DISMISSED"] as const;

export type ReportStatus = typeof REPORT_STATUSES[number];

/** Backend limit (`Report.MAX_REASON_LENGTH`). */
export const REPORT_REASON_MAX_LENGTH = 500;

/** Backend `Report` entity. `reporter`, `status` and `created` are set by the backend on creation. */
export interface ReportEntity {
    uri?: string;
    id?: number;
    /** `/users/{id}`, `/meetups/{id}` or `/reviews/{id}`. */
    targetUri: string;
    reason: string;
    status?: ReportStatus | (string & {});
    created?: string;
}

export type Report = ReportEntity & Resource;

/** What can be reported, as accepted by the backend (`Report.TARGET_URI_PATTERN`). */
export type ReportTargetKind = "users" | "meetups" | "reviews";

export type ReportTarget = {
    kind: ReportTargetKind | "unknown";
    /** Path of the backend resource (`/reviews/3`). */
    uri: string;
    /** Frontend route to open the reported content, when it can be resolved. */
    href?: string;
    label: string;
};

/** Plain view model rendered by the ADMIN panel (no HAL resources cross into the UI). */
export type ReportView = {
    id: number;
    reason: string;
    status: string;
    created?: string;
    reporterUsername?: string;
    target: ReportTarget;
};

const STATUS_LABELS: Record<ReportStatus, string> = {
    OPEN: "Abierto",
    RESOLVED: "Resuelto",
    DISMISSED: "Descartado",
};

export function reportStatusLabel(status: string): string {
    return STATUS_LABELS[status as ReportStatus] ?? status;
}

export function isReportStatus(value: string | undefined): value is ReportStatus {
    return !!value && (REPORT_STATUSES as readonly string[]).includes(value);
}

const KIND_LABELS: Record<ReportTargetKind, string> = {
    users: "Usuario",
    meetups: "Quedada",
    reviews: "Valoración",
};

/** `/users/ana`, `http://host/users/ana` → `{ kind: "users", id: "ana" }`. */
export function parseTargetUri(targetUri: string): { kind: ReportTargetKind | "unknown"; id?: string } {
    const [collection, id] = targetUri.replace(/^https?:\/\/[^/]+/, "").replace(/[?#].*$/, "").split("/").filter(Boolean);
    if (collection === "users" || collection === "meetups" || collection === "reviews") {
        return { kind: collection, id };
    }
    return { kind: "unknown", id };
}

export function reportTargetKindLabel(kind: ReportTarget["kind"]): string {
    return kind === "unknown" ? "Contenido" : KIND_LABELS[kind];
}

/** Validation shared by the report dialog: the reason is required and limited by the backend. */
export function validateReportReason(reason: string): string | undefined {
    const text = reason.trim();
    if (!text) return "Explica el motivo del reporte.";
    if (text.length > REPORT_REASON_MAX_LENGTH) return `El motivo no puede superar los ${REPORT_REASON_MAX_LENGTH} caracteres.`;
    return undefined;
}
