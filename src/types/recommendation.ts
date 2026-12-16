import type { Meetup } from "@/types/meetup";

/**
 * What the backend needs to recommend anything (`/meetups/search/recommended`, RF-9): meetups are
 * matched by the user's city and by at least one of their interests.
 */
export type MissingProfileField = "city" | "interests";

export type RecommendationsResult =
    | { kind: "ready"; meetups: Meetup[]; total: number; city: string }
    | { kind: "incomplete-profile"; missing: MissingProfileField[] }
    | { kind: "error"; message: string };
