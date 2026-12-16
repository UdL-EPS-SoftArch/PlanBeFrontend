import { Resource } from "halfred";
import type { Audited } from "@/types/hal";
import type { MeetupEntity } from "@/types/meetup";

/** Status ids of the invitation catalog (RF-4.3). Only the invitee moves PENDING to ACCEPTED/DECLINED. */
export type InvitationStatus = "PENDING" | "ACCEPTED" | "DECLINED" | (string & {});

/** The answer an invitee can give to a PENDING invitation. */
export type InvitationAnswer = "ACCEPTED" | "DECLINED";

/**
 * A row of `GET /invitations`. `invitee`, `invitedBy` and `meetup` are associations: Spring Data REST
 * only sends them as `_links`, so the service follows those links to build an `InvitationItem`.
 */
export interface InvitationEntity extends Audited {
    id?: number;
    uri?: string;
    status?: InvitationStatus;
}

export type Invitation = InvitationEntity & Resource;

/** Who an invitation is about, seen from the current user. */
export type InvitationDirection = "received" | "sent";

/** Minimal user data shown on an invitation card. */
export type InvitationPerson = {
    username: string;
    displayName?: string;
};

/** An invitation joined with its meetup and the two people involved, used by `/me/invitations`. */
export type InvitationItem = {
    id: string;
    status: InvitationStatus;
    created?: string;
    direction: InvitationDirection;
    invitee?: InvitationPerson;
    invitedBy?: InvitationPerson;
    meetup: InvitationMeetup;
};

/** The meetup of an invitation. Only the title is guaranteed: a meetup may no longer be readable. */
export type InvitationMeetup = Pick<MeetupEntity, "title">
    & Partial<Pick<MeetupEntity, "id" | "uri" | "startDate" | "endDate" | "status" | "visibility">>;

export function isPendingInvitation(status: InvitationStatus | undefined): boolean {
    return status === "PENDING";
}
