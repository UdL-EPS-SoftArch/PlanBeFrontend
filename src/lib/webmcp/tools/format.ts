import { HalError, getErrorMessage } from "@/lib/errors";
import { catalogId, meetupId, type MeetupEntity } from "@/types/meetup";

/**
 * Compact meetup returned to the agent. Only what the UI already shows publicly: no organizer
 * personal data (birth date, gender) and no audience restrictions beyond the meetup's own fields.
 */
export type MeetupResult = {
    id?: string;
    title: string;
    startDate: string;
    endDate?: string;
    city?: string;
    place?: string;
    category?: string;
    status?: string;
    capacity: number;
    price: number | null;
    url?: string;
};

export function meetupUrl(id: string | undefined): string | undefined {
    if (!id) return undefined;
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    return `${origin}/meetups/${id}`;
}

export function toMeetupResult(meetup: MeetupEntity): MeetupResult {
    const id = meetupId(meetup);
    return {
        id,
        title: meetup.title,
        startDate: meetup.startDate,
        endDate: meetup.endDate,
        city: meetup.location?.city,
        place: meetup.location?.name,
        category: catalogId(meetup.category),
        status: catalogId(meetup.status),
        capacity: meetup.capacity,
        price: typeof meetup.price === "number" ? meetup.price : null,
        url: meetupUrl(id),
    };
}

export const LOGIN_REQUIRED = {
    ok: false as const,
    status: 401,
    error: "Tienes que iniciar sesión en PlanBe para usar esta herramienta. / Sign in to PlanBe to use this tool.",
};

/** Backend errors become a tool result the agent can explain, never an exception. */
export function errorResult(error: unknown) {
    if (error instanceof HalError && error.status === 401) return LOGIN_REQUIRED;
    return {
        ok: false as const,
        status: error instanceof HalError ? error.status : undefined,
        error: getErrorMessage(error),
    };
}

export function readString(input: Record<string, unknown>, key: string): string | undefined {
    const value = input[key];
    if (typeof value === "number") return String(value);
    return typeof value === "string" && value.trim() ? value.trim() : undefined;
}
