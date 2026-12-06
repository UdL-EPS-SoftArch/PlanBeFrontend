import { Hourglass } from "lucide-react";
import { MeetupCard } from "@/components/meetups/MeetupCard";
import { catalogId } from "@/types/meetup";
import { isActiveParticipation, relationId, type MyParticipationItem } from "@/types/participation";
import { LeaveMeetupButton } from "./LeaveMeetupButton";

/**
 * A meetup of the "Participo" tab: the meetup card plus the user's status and, while the
 * participation is active and the meetup still open, the action to leave it (RF-4.1, RF-4.2).
 */
export function ParticipationCard({ item }: { item: MyParticipationItem }) {
    const { participation, meetup } = item;
    const participationId = participation.id ?? relationId(participation.uri);
    const meetupStatus = catalogId(meetup.status);
    const closed = meetupStatus === "CANCELLED" || meetupStatus === "FINISHED";
    const canLeave = isActiveParticipation(participation.status) && !closed && participationId !== undefined;
    const waiting = participation.status === "WAITING";

    const footer = (waiting || canLeave) ? (
        <div className="flex flex-col gap-3">
            {waiting && (
                <p data-testid="waiting-list-hint" className="flex gap-2 text-sm text-ink-soft">
                    <Hourglass className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                    Estás en la lista de espera. Si se libera una plaza, se asigna por orden de llegada y te avisaremos.
                </p>
            )}
            {canLeave && (
                <div>
                    <LeaveMeetupButton participationId={participationId} status={participation.status} size="sm" />
                </div>
            )}
        </div>
    ) : undefined;

    return (
        <MeetupCard
            meetup={meetup}
            context="participant"
            participationStatus={participation.status}
            footer={footer}
        />
    );
}
