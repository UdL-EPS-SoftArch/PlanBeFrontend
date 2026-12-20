"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowUpRight, CalendarDays, Check, Mail, Send, X } from "lucide-react";
import { InvitationService } from "@/api/invitationApi";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { clientAuthProvider } from "@/lib/authProvider";
import { getErrorMessage } from "@/lib/errors";
import { catalogLabel, meetupId } from "@/types/meetup";
import { isPendingInvitation, type InvitationAnswer, type InvitationItem, type InvitationPerson, type InvitationStatus } from "@/types/invitation";

const TIME_ZONE = "Europe/Madrid";

const STATUS: Record<string, { label: string; variant: "success" | "warning" | "muted" }> = {
    PENDING: { label: "Pendiente", variant: "warning" },
    ACCEPTED: { label: "Aceptada", variant: "success" },
    DECLINED: { label: "Rechazada", variant: "muted" },
};

export function InvitationStatusBadge({ status }: { status: string }) {
    const s = STATUS[status] ?? { label: catalogLabel(status) ?? status, variant: "muted" as const };
    return <Badge variant={s.variant} data-testid="invitation-status">{s.label}</Badge>;
}

function personLabel(person: InvitationPerson | undefined): string {
    if (!person) return "alguien";
    return person.displayName?.trim() || person.username;
}

function formatDate(value: string | undefined, withTime: boolean): string | undefined {
    if (!value) return undefined;
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return undefined;
    return date.toLocaleString("es-ES", {
        day: "numeric",
        month: "short",
        year: "numeric",
        ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
        timeZone: TIME_ZONE,
    });
}

/** One invitation of `/me/invitations`. Pending received invitations can be accepted or declined (RF-4.3). */
export function InvitationCard({ item }: { item: InvitationItem }) {
    const router = useRouter();
    const service = useMemo(() => new InvitationService(clientAuthProvider()), []);
    const [busy, setBusy] = useState<InvitationAnswer | null>(null);
    const [error, setError] = useState<string | null>(null);
    // Local status that updates immediately after answering, before router.refresh() reloads the page
    const [localStatus, setLocalStatus] = useState<InvitationStatus>(item.status);

    const received = item.direction === "received";
    // Declining a private meetup removes access to its detail (only PENDING/ACCEPTED invitees see it),
    // so do not link to a page that would answer "No tienes acceso".
    const lostAccess = received && localStatus === "DECLINED" && item.meetup.visibility === "PRIVATE";
    const id = meetupId(item.meetup);
    const detailHref = id && !lostAccess ? `/meetups/${id}` : undefined;
    const canAnswer = received && isPendingInvitation(localStatus);
    const when = formatDate(item.meetup.startDate, true);
    const sentOn = formatDate(item.created, false);

    async function answer(status: InvitationAnswer) {
        const previousStatus = localStatus;
        setBusy(status);
        setError(null);
        // Optimistic update: change status immediately for instant UI feedback
        setLocalStatus(status);
        try {
            await service.answer(item.id, status);
            toast.success(status === "ACCEPTED"
                ? "Invitación aceptada. Te hemos apuntado a la quedada."
                : "Invitación rechazada");
            router.refresh();
        } catch (caught) {
            // Revert on error
            setLocalStatus(previousStatus);
            const message = getErrorMessage(caught);
            setError(message);
            toast.error(message);
        } finally {
            setBusy(null);
        }
    }

    return (
        <article
            data-testid="invitation-card"
            className="flex h-full flex-col gap-4 rounded-xl border bg-card p-5 text-card-foreground shadow-[0_1px_2px_rgba(22,24,29,0.04)]"
        >
            <div className="flex items-start justify-between gap-3">
                <p className="flex items-center gap-2 text-sm text-ink-soft">
                    {received ? <Mail className="size-4" aria-hidden="true" /> : <Send className="size-4" aria-hidden="true" />}
                    {received
                        ? <span>Te invita <strong className="font-semibold text-foreground">{personLabel(item.invitedBy)}</strong></span>
                        : <span>Invitaste a <strong className="font-semibold text-foreground">{personLabel(item.invitee)}</strong></span>}
                </p>
                <InvitationStatusBadge status={localStatus} />
            </div>

            <div className="flex flex-col gap-2">
                <h3 className="text-xl font-semibold leading-snug">
                    {detailHref
                        ? <Link href={detailHref} className="hover:text-primary hover:underline">{item.meetup.title}</Link>
                        : item.meetup.title}
                </h3>
                {when && (
                    <span className="flex items-center gap-2 text-sm text-ink-soft">
                        <CalendarDays className="size-4" aria-hidden="true" /> {when}
                    </span>
                )}
                {!detailHref && (
                    <span data-testid="invitation-no-access" className="text-sm text-ink-soft">
                        Ya no tienes acceso a los detalles de esta quedada.
                    </span>
                )}
                {sentOn && <span className="text-xs text-ink-soft">Enviada el {sentOn}</span>}
            </div>

            {error && (
                <p role="alert" data-testid="invitation-error" className="rounded-lg bg-destructive-soft px-3 py-2 text-sm text-destructive-soft-foreground">
                    {error}
                </p>
            )}

            <div className="mt-auto flex flex-wrap items-center gap-2 border-t pt-3">
                {canAnswer && (
                    <>
                        <Button
                            type="button"
                            size="sm"
                            data-testid="accept-invitation"
                            disabled={busy !== null}
                            onClick={() => void answer("ACCEPTED")}
                        >
                            <Check aria-hidden="true" /> {busy === "ACCEPTED" ? "Aceptando…" : "Aceptar"}
                        </Button>
                        <ConfirmDialog
                            trigger={
                                <Button type="button" size="sm" variant="outline" data-testid="decline-invitation" disabled={busy !== null}>
                                    <X aria-hidden="true" /> Rechazar
                                </Button>
                            }
                            title="¿Rechazar la invitación?"
                            description="No podrás cambiar la respuesta después. Si la quedada es privada, dejarás de tener acceso a ella."
                            confirmLabel="Rechazar invitación"
                            onConfirm={() => answer("DECLINED")}
                        />
                    </>
                )}
                {received && localStatus === "ACCEPTED" && (
                    <Link
                        href="/me/meetups?tab=participating"
                        data-testid="invitation-participation-link"
                        className="text-sm font-medium text-primary hover:underline"
                    >
                        Ver en Mis quedadas
                    </Link>
                )}
                {detailHref && (
                    <Link href={detailHref} className="ml-auto inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
                        Ver quedada <ArrowUpRight className="size-4" aria-hidden="true" />
                    </Link>
                )}
            </div>
        </article>
    );
}
