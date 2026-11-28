import Link from "next/link";
import { ArrowUpRight, Clock, MapPin, Pencil, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { formatPrice } from "@/lib/format";
import { catalogId, catalogLabel, meetupId, type MeetupEntity } from "@/types/meetup";
import type { ParticipationStatus } from "@/types/participation";

const TIME_ZONE = "Europe/Madrid";

const STATUS: Record<string, { label: string; variant: "success" | "warning" | "danger" | "muted" }> = {
    OPEN: { label: "Abierta", variant: "success" },
    FULL: { label: "Completa", variant: "warning" },
    CANCELLED: { label: "Cancelada", variant: "danger" },
    FINISHED: { label: "Finalizada", variant: "muted" },
    DRAFT: { label: "Borrador", variant: "muted" },
};

const PARTICIPATION_STATUS: Record<string, { label: string; variant: "success" | "warning" | "muted" }> = {
    CONFIRMED: { label: "Confirmada", variant: "success" },
    WAITING: { label: "En lista de espera", variant: "warning" },
    CANCELLED: { label: "Cancelada", variant: "muted" },
};

const VISIBILITY: Record<string, string> = { PUBLIC: "Pública", PRIVATE: "Privada", GROUP: "Grupo" };

export function MeetupStatusBadge({ status }: { status?: MeetupEntity["status"] }) {
    const id = catalogId(status);
    if (!id) return null;
    const s = STATUS[id] ?? { label: catalogLabel(status) ?? id, variant: "muted" as const };
    return <Badge variant={s.variant}>{s.label}</Badge>;
}

/** Status of the current user's participation, kept separate from the meetup's own status. */
export function ParticipationStatusBadge({ status }: { status?: ParticipationStatus }) {
    if (!status) return null;
    const s = PARTICIPATION_STATUS[status] ?? { label: catalogLabel(status) ?? status, variant: "muted" as const };
    return <Badge variant={s.variant} data-testid="participation-status">{s.label}</Badge>;
}

function formatWhen(start: string, end?: string): string {
    const startDate = new Date(start);
    const day = startDate.toLocaleDateString("es-ES", { weekday: "short", timeZone: TIME_ZONE });
    const time = (d: Date) => d.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit", timeZone: TIME_ZONE });
    const label = day.charAt(0).toUpperCase() + day.slice(1).replace(".", "");
    return end ? `${label} · ${time(startDate)} – ${time(new Date(end))}` : `${label} · ${time(startDate)}`;
}

/**
 * Card used in every meetup list. In `/me/meetups` it also states whether the user organizes or
 * attends the meetup and links directly to the detail and edit pages.
 */
export function MeetupCard({
    meetup,
    context,
    participationStatus,
    showEdit = false,
}: {
    meetup: MeetupEntity;
    context?: "organizer" | "participant";
    participationStatus?: ParticipationStatus;
    showEdit?: boolean;
}) {
    const start = new Date(meetup.startDate);
    const day = start.toLocaleDateString("es-ES", { day: "2-digit", timeZone: TIME_ZONE });
    const month = start.toLocaleDateString("es-ES", { month: "short", timeZone: TIME_ZONE }).replace(".", "");
    const place = [meetup.location?.name || meetup.location?.address, meetup.location?.city].filter(Boolean).join(", ");
    const category = catalogLabel(meetup.category);
    const id = meetupId(meetup);
    const detailHref = id ? `/meetups/${id}` : "/meetups";

    return (
        <article
            data-testid="meetup-card"
            className="group flex h-full flex-col gap-4 rounded-xl border bg-card p-5 text-card-foreground shadow-[0_1px_2px_rgba(22,24,29,0.04)] transition-shadow hover:shadow-[0_1px_2px_rgba(22,24,29,0.06),0_8px_24px_rgba(22,24,29,0.08)]"
        >
            <div className="flex items-start justify-between gap-3">
                <div className="flex h-16 w-[60px] shrink-0 flex-col items-center justify-center rounded-xl bg-accent text-accent-foreground">
                    <span className="font-display text-2xl font-bold leading-none">{day}</span>
                    <span className="mt-1 text-xs font-semibold uppercase tracking-[0.08em]">{month}</span>
                </div>
                <div className="flex flex-wrap justify-end gap-1.5">
                    {context === "organizer" && <Badge variant="accent">Organizas</Badge>}
                    {context === "participant" && <Badge variant="secondary">Participas</Badge>}
                    {participationStatus && <ParticipationStatusBadge status={participationStatus} />}
                    {category && <Badge variant="muted" className="rounded-md">{category}</Badge>}
                    {meetup.visibility && meetup.visibility !== "PUBLIC" && (
                        <Badge variant="outline" className="rounded-md">{VISIBILITY[meetup.visibility]}</Badge>
                    )}
                    <MeetupStatusBadge status={meetup.status} />
                </div>
            </div>
            <div className="flex flex-col gap-2">
                <h3 className="text-xl font-semibold leading-snug group-hover:text-primary">
                    <Link href={detailHref} className="hover:underline">{meetup.title}</Link>
                </h3>
                <span className="flex items-center gap-2 text-sm text-ink-soft">
                    <Clock className="size-4" aria-hidden="true" />
                    {formatWhen(meetup.startDate, meetup.endDate)}
                </span>
                {place && (
                    <span className="flex items-center gap-2 text-sm text-ink-soft">
                        <MapPin className="size-4" aria-hidden="true" />
                        {place}
                    </span>
                )}
            </div>
            <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-2 border-t pt-3 text-sm text-ink-soft">
                <span className="flex items-center gap-2">
                    <Users className="size-4" aria-hidden="true" />
                    {meetup.capacity === 1 ? "1 plaza" : `${meetup.capacity} plazas`}
                </span>
                <span data-testid="meetup-price" className="ml-auto font-semibold text-foreground">{formatPrice(meetup.price)}</span>
                <Link href={detailHref} className="inline-flex items-center gap-1 font-medium text-primary hover:underline">
                    Ver detalle <ArrowUpRight className="size-4" aria-hidden="true" />
                </Link>
                {showEdit && id && (
                    <Link href={`/meetups/${id}/edit`} className="inline-flex items-center gap-1 font-medium text-primary hover:underline">
                        <Pencil className="size-4" aria-hidden="true" /> Editar
                    </Link>
                )}
            </div>
        </article>
    );
}
