import { Resource } from "halfred";
import type { Audited } from "@/types/hal";

/** Status ids of the participation catalog (RF-5). */
export type ParticipationStatus = "CONFIRMED" | "WAITING" | "CANCELLED" | (string & {});

/** A row of `GET /participations`. Associations arrive as HAL links, not inline values. */
export interface ParticipationEntity extends Audited {
    id?: number;
    uri?: string;
    participant?: string;
    meetup?: string;
    status?: ParticipationStatus;
    joinedAt?: string;
}

export type Participation = ParticipationEntity & Resource;

/** A participation joined with the meetup it points to, used by `/me/meetups`. */
export type MyParticipationItem = {
    participation: ParticipationEntity;
    meetup: import("@/types/meetup").MeetupEntity;
};

/**
 * Reads the id from an association serialized as a URI, a plain id or a HAL object.
 * Works for `participant`, `meetup` and similar Spring Data REST relations.
 */
export function relationId(value: unknown): string | undefined {
    if (value === undefined || value === null) return undefined;
    if (typeof value === "string" || typeof value === "number") {
        const segment = String(value).replace(/[?#].*$/, "").replace(/\/+$/, "").split("/").filter(Boolean).pop();
        return segment || undefined;
    }
    if (typeof value === "object") {
        const object = value as Record<string, unknown>;
        return relationId(object.id ?? object.username ?? object.uri ?? object.href);
    }
    return undefined;
}

/** Only CONFIRMED and WAITING occupy a slot; CANCELLED rows are kept as history. */
export function isActiveParticipation(status: ParticipationStatus | undefined): boolean {
    return status === "CONFIRMED" || status === "WAITING";
}
