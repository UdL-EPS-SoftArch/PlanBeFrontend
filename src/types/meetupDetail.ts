import type { GroupEntity } from "@/types/group";
import type { MeetupEntity } from "@/types/meetup";
import type { ParticipationStatus } from "@/types/participation";
import type { ReviewEntity } from "@/types/review";

/** Plain, serializable data passed from the Server Component to `MeetupActions`. */
export type MeetupSummary = {
    username: string;
    displayName?: string;
    city?: string;
};

export type GroupSummary = Pick<GroupEntity, "id" | "name" | "description" | "visibility"> & {
    ownedBy?: string;
};

export type InterestSummary = {
    ref: string;
    name: string;
};

export type MyParticipation = {
    id?: number;
    status?: ParticipationStatus;
};

/** Occurrence that generated this one, resolved from the HAL `previousOccurrence` link. */
export type PreviousOccurrenceSummary = {
    id: number;
    title: string;
};

export type MeetupPermissions = {
    canJoin: boolean;
    canLeave: boolean;
    canEdit: boolean;
    canDelete: boolean;
    canCancel: boolean;
    canInvite: boolean;
    canComment: boolean;
    canRate: boolean;
    canChat: boolean;
};

/**
 * View model of `/meetups/[id]`: no HAL resources cross the server/client boundary, so there
 * are no hydration mismatches when the client component reuses this data after `router.refresh()`.
 */
export type MeetupDetailData = {
    meetup: MeetupEntity;
    organizer?: MeetupSummary;
    group?: GroupSummary;
    tags: InterestSummary[];
    participation?: MyParticipation;
    previousOccurrence?: PreviousOccurrenceSummary;
    /** Current user's own review for this meetup, when it exists. */
    myReview?: ReviewEntity;
    /** Id of a PENDING invitation the signed-in user received for this meetup, if any. */
    pendingInvitationId?: string;
    occupied: number;
    free: number;
    isFull: boolean;
    permissions: MeetupPermissions;
};
