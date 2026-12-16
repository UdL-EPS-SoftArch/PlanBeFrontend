import type { Resource } from "halfred";
import { getEmbedded, getHal, patchHal, postHal, followLink } from "./halClient";
import type { AuthProvider } from "@/lib/authProvider";
import type { MeetupEntity } from "@/types/meetup";
import { relationId, type MyParticipationItem, type ParticipationEntity, type ParticipationStatus } from "@/types/participation";

/** HAL service for participations (RF-5 and the “Participo” tab of `/me/meetups`). */
export class ParticipationService {
    constructor(private authProvider: AuthProvider) {
    }

    /**
     * Joins a meetup. The backend decides CONFIRMED (there was a free spot) or WAITING (the meetup
     * is full) and returns it in the created resource, so the UI never promises a spot it did not get.
     */
    async join(meetupId: string | number): Promise<ParticipationStatus | undefined> {
        const created = await postHal("/participations", { meetup: `/meetups/${meetupId}` }, this.authProvider);
        return (created?.original() as ParticipationEntity | undefined)?.status;
    }

    /** Leaves by cancelling the latest participation (CANCELLED rows are kept as history). */
    async leave(participationId: string | number): Promise<void> {
        await patchHal(`/participations/${participationId}`, { status: "CANCELLED" }, this.authProvider);
    }

    /**
     * `GET /participations/search/findMyParticipations`, joined with each related meetup.
     * Only the latest row per meetup is returned: an old CANCELLED row is history, not a current
     * participation. A meetup that can no longer be read still appears as a minimal card so the
     * user can see the status of a participation in a private/group meetup they have left.
     */
    async findMyParticipations(): Promise<MyParticipationItem[]> {
        const resource = await getHal("/participations/search/findMyParticipations", this.authProvider);
        const rows = getEmbedded<ParticipationEntity>(resource, "participations");

        const items = await Promise.all(rows.map(async row => this.withMeetup(row)));
        const latest = new Map<string, MyParticipationItem>();
        for (const item of items) {
            const meetupId = relationId(item.participation.meetup) ?? relationId(item.meetup);
            const key = meetupId ?? `row-${relationId(item.participation) ?? Math.random()}`;
            const current = latest.get(key);
            const currentId = Number(relationId(current?.participation) ?? -1);
            const nextId = Number(relationId(item.participation) ?? -1);
            if (!current || nextId >= currentId) latest.set(key, item);
        }
        return [...latest.values()];
    }

    private async withMeetup(row: ParticipationEntity & Resource): Promise<MyParticipationItem> {
        try {
            const meetup = await followLink<MeetupEntity>(row, "meetup", this.authProvider);
            if (meetup.title) return { participation: row, meetup };
        } catch {
            // Fall through to the minimal card below.
        }

        const id = relationId(row.meetup);
        const joinedAt = row.joinedAt ?? new Date(0).toISOString();
        const meetup: MeetupEntity = {
            id: id ? Number(id) : undefined,
            uri: typeof row.meetup === "string" ? row.meetup : `/meetups/${id ?? ""}`,
            title: id ? `Quedada #${id}` : "Quedada",
            capacity: 0,
            startDate: joinedAt,
            endDate: joinedAt,
        };
        return { participation: row, meetup };
    }
}
