import type { Resource } from "halfred";
import { followLink, getHal, getPage, patchHal, postHal } from "./halClient";
import type { AuthProvider } from "@/lib/authProvider";
import type { PageInfo } from "@/types/hal";
import type { MeetupEntity } from "@/types/meetup";
import {
    parseTargetUri,
    reportTargetKindLabel,
    type ReportEntity,
    type ReportStatus,
    type ReportTarget,
    type ReportView,
} from "@/types/report";
import type { UserEntity } from "@/types/user";

export type ReportPage = {
    items: ReportView[];
    page: PageInfo | null;
};

function lastSegment(value: string | number | undefined | null): string | undefined {
    if (value === undefined || value === null) return undefined;
    return String(value).replace(/[?#{].*$/, "").replace(/\/+$/, "").split("/").filter(Boolean).pop() || undefined;
}

/**
 * HAL service for reports (RF-11).
 *
 * Any user creates reports (`POST /reports`); the backend sets reporter, `OPEN` status and date.
 * Only an ADMIN lists every report (`GET /reports/search/findByStatus`) and changes its status
 * (`PATCH /reports/{id}`); a regular user gets a 403 there.
 */
export class ReportService {
    constructor(private authProvider: AuthProvider) {
    }

    async createReport(targetUri: string, reason: string): Promise<void> {
        await postHal("/reports", { targetUri, reason: reason.trim() }, this.authProvider);
    }

    /** One page of reports with the given status, newest first, with reporter and target resolved. */
    async findByStatus(status: ReportStatus, page = 0, size = 20): Promise<ReportPage> {
        const halPage = await getPage<ReportEntity>("/reports/search/findByStatus", "reports", this.authProvider, {
            status, page, size, sort: "created,desc",
        });
        const items = await Promise.all(halPage.items.map(report => this.toView(report)));
        return { items, page: halPage.page };
    }

    async updateStatus(id: number | string, status: Exclude<ReportStatus, "OPEN">): Promise<void> {
        await patchHal(`/reports/${id}`, { status }, this.authProvider);
    }

    private async toView(report: ReportEntity & Resource): Promise<ReportView> {
        let reporterUsername: string | undefined;
        try {
            const reporter = await followLink<UserEntity>(report, "reporter", this.authProvider);
            reporterUsername = reporter.username ?? lastSegment(reporter.uri);
        } catch {
            reporterUsername = undefined;
        }
        return {
            id: Number(report.id ?? lastSegment(report.uri ?? report.link?.("self")?.href) ?? 0),
            reason: report.reason,
            status: String(report.status ?? "OPEN"),
            created: report.created,
            reporterUsername,
            target: await this.resolveTarget(report.targetUri),
        };
    }

    /**
     * Turns a `targetUri` into a link to the reported content. Users and meetups map directly;
     * a review is opened in its meetup (`/meetups/{id}#valoraciones`). Content that no longer
     * exists keeps its label without a link.
     */
    async resolveTarget(targetUri: string): Promise<ReportTarget> {
        const { kind, id } = parseTargetUri(targetUri);
        const base = { kind, uri: targetUri, label: `${reportTargetKindLabel(kind)} ${id ?? ""}`.trim() };
        if (!id) return base;
        try {
            switch (kind) {
                case "users":
                    return { ...base, label: `Usuario @${id}`, href: `/users/${id}` };
                case "meetups": {
                    const meetup = await getHal(`/meetups/${id}`, this.authProvider);
                    const title = (meetup.original() as MeetupEntity | undefined)?.title;
                    return { ...base, label: title ? `Quedada «${title}»` : `Quedada ${id}`, href: `/meetups/${id}` };
                }
                case "reviews": {
                    const review = await getHal(`/reviews/${id}`, this.authProvider);
                    const meetup = await followLink<MeetupEntity>(review, "meetup", this.authProvider);
                    const meetupId = meetup.id ?? lastSegment(meetup.uri);
                    const label = meetup.title ? `Valoración en «${meetup.title}»` : `Valoración ${id}`;
                    return { ...base, label, href: meetupId ? `/meetups/${meetupId}#valoraciones` : undefined };
                }
                default:
                    return base;
            }
        } catch {
            return base;
        }
    }
}
