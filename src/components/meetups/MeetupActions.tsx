"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CalendarPlus, Check, CheckCircle2, CircleAlert, Hourglass, Mail, MailPlus, MessageCircle, Pencil, Trash2, X, XCircle } from "lucide-react";
import { MeetupService } from "@/api/meetupApi";
import { ParticipationService } from "@/api/participationApi";
import { InvitationService } from "@/api/invitationApi";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { LeaveMeetupButton } from "@/components/participation/LeaveMeetupButton";
import { Button } from "@/components/ui/button";
import { clientAuthProvider } from "@/lib/authProvider";
import { getErrorMessage, HalError } from "@/lib/errors";
import { restrictionErrorMessage, type JoinEligibility } from "@/lib/meetupRestrictions";
import type { Visibility } from "@/types/meetup";
import type { MeetupPermissions } from "@/types/meetupDetail";
import type { ParticipationStatus } from "@/types/participation";
import { isPendingInvitation, type InvitationAnswer } from "@/types/invitation";
import { InviteForm } from "./InviteForm";

type BusyAction = "join" | "cancel" | "delete";

/** What the user gets after joining: the backend decides it from the free spots. */
function joinedMessage(status: ParticipationStatus | undefined): string {
    if (status === "WAITING") return "La quedada está completa: te has apuntado a la lista de espera";
    if (status === "CONFIRMED") return "Te has apuntado: tienes plaza confirmada";
    return "Te has apuntado a la quedada";
}

/** Action bar of `/meetups/[id]`. Each button is rendered only when the backend would allow it. */
export function MeetupActions({
    meetupId,
    permissions,
    participationId,
    participationStatus,
    joinEligibility,
    isFull = false,
    visibility = "PUBLIC",
    organizerUsername,
    pendingInvitationId,
}: {
    meetupId: string;
    permissions: MeetupPermissions;
    participationId?: number;
    participationStatus?: ParticipationStatus;
    joinEligibility?: JoinEligibility;
    /** A full meetup still accepts joins, but they go to the waiting list (RF-4.2). */
    isFull?: boolean;
    visibility?: Visibility;
    organizerUsername?: string;
    /** Id of a PENDING invitation the signed-in user received for this meetup, if any. */
    pendingInvitationId?: string;
}) {
    const router = useRouter();
    const services = useMemo(() => {
        const auth = clientAuthProvider();
        return {
            participations: new ParticipationService(auth),
            meetups: new MeetupService(auth),
            invitations: new InvitationService(auth),
        };
    }, []);
    const [busy, setBusy] = useState<BusyAction | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [answerBusy, setAnswerBusy] = useState<InvitationAnswer | null>(null);
    const [answerError, setAnswerError] = useState<string | null>(null);
    const [inviteOpen, setInviteOpen] = useState(false);
    const active = participationStatus === "CONFIRMED" || participationStatus === "WAITING";
    // A private meetup is joined by accepting an invitation, never with "Unirme" (RF-4.3).
    const joinsByInvitation = visibility === "PRIVATE" && !active && !permissions.canEdit && !permissions.canInvite;

    async function run(
        action: BusyAction,
        successMessage: string | (() => string),
        request: () => Promise<void>,
        afterSuccess?: () => void,
    ): Promise<boolean> {
        setBusy(action);
        setError(null);
        try {
            await request();
            toast.success(typeof successMessage === "function" ? successMessage() : successMessage);
            if (afterSuccess) afterSuccess();
            else router.refresh();
            return true;
        } catch (caught) {
            const message = getErrorMessage(caught);
            setError(message);
            toast.error(message);
            return false;
        } finally {
            setBusy(null);
        }
    }

    async function join() {
        let status: ParticipationStatus | undefined;
        await run("join", () => joinedMessage(status), async () => {
            try {
                status = await services.participations.join(meetupId);
            } catch (caught) {
                const restriction = caught instanceof HalError && caught.status === 403 && joinEligibility
                    ? restrictionErrorMessage(joinEligibility)
                    : undefined;
                throw restriction ? new Error(restriction) : caught;
            }
        });
    }

    async function answer(status: InvitationAnswer) {
        setAnswerBusy(status);
        setAnswerError(null);
        try {
            await services.invitations.answer(pendingInvitationId!, status);
            toast.success(status === "ACCEPTED"
                ? "Invitación aceptada. Te hemos apuntado a la quedada."
                : "Invitación rechazada");
            router.refresh();
        } catch (caught) {
            const message = getErrorMessage(caught);
            setAnswerError(message);
            toast.error(message);
        } finally {
            setAnswerBusy(null);
        }
    }

    return (
        <section aria-label="Acciones de la quedada" className="rounded-xl border bg-card p-5">
            <h2 className="font-display text-lg font-semibold">Tu participación</h2>
            <p className="mt-1 text-sm text-ink-soft">
                Solo se muestran las acciones que tienes permiso para realizar.
            </p>

            {participationStatus === "CONFIRMED" && (
                <p
                    data-testid="participation-confirmed"
                    role="status"
                    className="mt-4 flex gap-2 rounded-lg border border-success-soft bg-success-soft px-3 py-2 text-sm text-success-soft-foreground"
                >
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                    <span>Tienes plaza confirmada.</span>
                </p>
            )}

            {participationStatus === "WAITING" && (
                <div
                    data-testid="waiting-list-notice"
                    role="status"
                    className="mt-4 flex gap-2 rounded-lg border border-warning-soft bg-warning-soft px-3 py-2 text-sm text-warning-soft-foreground"
                >
                    <Hourglass className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                    <div>
                        <p className="font-semibold">Estás en la lista de espera</p>
                        <p className="mt-1">
                            La quedada está completa. Si alguien la abandona, la plaza pasa a la primera persona
                            de la lista y te avisaremos. Hasta entonces, no tienes plaza confirmada.
                        </p>
                    </div>
                </div>
            )}

            {joinsByInvitation && (
                <p
                    data-testid="private-invitation-hint"
                    className="mt-4 flex gap-2 rounded-lg border bg-muted px-3 py-2 text-sm text-ink-soft"
                >
                    <Mail className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                    <span>
                        Esta quedada es privada: para apuntarte, acepta tu invitación en{" "}
                        <Link href="/me/invitations" className="font-medium text-primary hover:underline">Invitaciones</Link>.
                    </span>
                </p>
            )}

            {pendingInvitationId && !active && visibility === "PRIVATE" && (
                <section
                    aria-label="Responder a la invitación"
                    className="mt-4 flex gap-2 rounded-lg border border-primary-soft bg-primary-soft px-3 py-2 text-sm text-primary-soft-foreground"
                >
                    <Mail className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                    <span>Tienes una invitación pendiente para esta quedada.</span>
                    <div className="mt-2 flex flex-wrap gap-2">
                        <Button
                            type="button"
                            size="sm"
                            data-testid="accept-invitation"
                            disabled={answerBusy !== null}
                            onClick={() => void answer("ACCEPTED")}
                        >
                            <Check aria-hidden="true" />
                            {answerBusy === "ACCEPTED" ? "Aceptando…" : "Aceptar"}
                        </Button>
                        <ConfirmDialog
                            trigger={
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    data-testid="decline-invitation"
                                    disabled={answerBusy !== null}
                                >
                                    <X aria-hidden="true" /> Rechazar
                                </Button>
                            }
                            title="¿Rechazar la invitación?"
                            description="No podrás cambiar la respuesta después. Si la quedada es privada, dejarás de tener acceso a ella."
                            confirmLabel="Rechazar invitación"
                            onConfirm={() => answer("DECLINED")}
                        />
                    </div>
                    {answerError && (
                        <p role="alert" data-testid="meetup-action-error" className="mt-2 rounded-lg bg-destructive-soft px-3 py-2 text-sm text-destructive-soft-foreground">
                            {answerError}
                        </p>
                    )}
                </section>
            )}

            {permissions.canJoin && joinEligibility && !joinEligibility.eligible && joinEligibility.reason && (
                <p
                    id="join-restriction-warning"
                    data-testid="join-eligibility"
                    role="alert"
                    className="mt-4 flex gap-2 rounded-lg border border-warning-soft bg-warning-soft px-3 py-2 text-sm text-warning-soft-foreground"
                >
                    <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                    <span>{joinEligibility.reason} El servidor rechazará la solicitud.</span>
                </p>
            )}

            <div className="mt-4 flex flex-wrap gap-2">
                {permissions.canJoin && (
                    <Button
                        type="button"
                        data-testid="join-meetup"
                        aria-describedby={joinEligibility && !joinEligibility.eligible ? "join-restriction-warning" : undefined}
                        disabled={busy !== null}
                        onClick={() => void join()}
                    >
                        <CalendarPlus aria-hidden="true" />
                        {busy === "join" ? "Apuntándote…" : isFull ? "Apuntarme a la lista de espera" : "Unirme"}
                    </Button>
                )}

                {permissions.canLeave && participationId !== undefined && (
                    <LeaveMeetupButton
                        participationId={participationId}
                        status={participationStatus}
                        disabled={busy !== null}
                        onError={setError}
                    />
                )}

                {permissions.canEdit && (
                    <Button asChild variant="outline">
                        <Link href={`/meetups/${meetupId}/edit`} data-testid="edit-meetup">
                            <Pencil aria-hidden="true" /> Editar
                        </Link>
                    </Button>
                )}

                {permissions.canCancel && (
                    <ConfirmDialog
                        trigger={
                            <Button type="button" variant="destructive" data-testid="cancel-meetup" disabled={busy !== null}>
                                <XCircle aria-hidden="true" /> Cancelar quedada
                            </Button>
                        }
                        title="¿Cancelar la quedada?"
                        description="La quedada dejará de estar abierta y se avisará a las personas apuntadas."
                        confirmLabel="Cancelar quedada"
                        onConfirm={() => {
                            void run("cancel", "Quedada cancelada", async () => {
                                await services.meetups.updateMeetup(meetupId, { status: "CANCELLED" });
                            }, () => router.push(`/meetups/${meetupId}?cancelled=1`));
                        }}
                    />
                )}

                {permissions.canDelete && (
                    <ConfirmDialog
                        trigger={
                            <Button type="button" variant="destructive" data-testid="delete-meetup" disabled={busy !== null}>
                                <Trash2 aria-hidden="true" /> Eliminar
                            </Button>
                        }
                        title="¿Eliminar la quedada?"
                        description="Se borrará permanentemente y no se podrá recuperar. Si solo quieres cerrarla, usa «Cancelar quedada»."
                        confirmLabel="Eliminar quedada"
                        onConfirm={() => {
                            void run("delete", "Quedada eliminada", async () => {
                                await services.meetups.deleteMeetup(meetupId);
                            }, () => router.push("/me/meetups?deleted=1"));
                        }}
                    />
                )}

                {permissions.canInvite && (
                    <Button
                        type="button"
                        variant="outline"
                        data-testid="invite-meetup"
                        aria-expanded={inviteOpen}
                        onClick={() => setInviteOpen(open => !open)}
                    >
                        <MailPlus aria-hidden="true" /> Invitar
                    </Button>
                )}

                {permissions.canComment && (
                    <Button asChild variant="ghost">
                        <a href="#comentarios" data-testid="comment-meetup">
                            <MessageCircle aria-hidden="true" /> Comentar
                        </a>
                    </Button>
                )}
            </div>

            {inviteOpen && (
                <InviteForm
                    meetupId={meetupId}
                    organizerUsername={organizerUsername}
                    onInvited={() => setInviteOpen(false)}
                />
            )}

            {error && <p role="alert" data-testid="meetup-action-error" className="mt-4 rounded-lg bg-destructive-soft px-3 py-2 text-sm text-destructive-soft-foreground">{error}</p>}
        </section>
    );
}
