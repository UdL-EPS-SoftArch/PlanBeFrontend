import type { Resource } from "halfred";
import { followLink, getEmbedded, getHal, patchHal, postHal, withQuery } from "./halClient";
import type { AuthProvider } from "@/lib/authProvider";
import { HalError } from "@/lib/errors";
import type { MeetupEntity } from "@/types/meetup";
import type { UserEntity } from "@/types/user";
import { relationId } from "@/types/participation";
import type {
    InvitationAnswer,
    InvitationEntity,
    InvitationItem,
    InvitationPerson,
} from "@/types/invitation";

/**
 * The backend answers these errors without a `message` in the body, so the status code is the
 * only hint: translate it here, where we know which request failed.
 */
function inviteError(error: unknown, username: string): unknown {
    if (!(error instanceof HalError)) return error;
    if (error.status === 409) {
        return new HalError(409, `${username} ya tiene una invitación para esta quedada, o la quedada está cerrada.`);
    }
    if (error.status === 400 || error.status === 404) {
        return new HalError(error.status, `No existe ningún usuario llamado «${username}».`);
    }
    if (error.status === 403) {
        return new HalError(403, `No puedes invitar a ${username} a esta quedada.`);
    }
    return error;
}

function answerError(error: unknown): unknown {
    if (!(error instanceof HalError)) return error;
    if (error.status === 409) {
        return new HalError(409, "Esta invitación ya no se puede responder: ya tiene respuesta o la quedada está cerrada.");
    }
    if (error.status === 403) {
        return new HalError(403, "No puedes responder a esta invitación.");
    }
    return error;
}

/** HAL service for invitations (RF-4.3): the organizer invites, the invitee accepts or declines. */
export class InvitationService {
    constructor(private authProvider: AuthProvider) {
    }

    /** `POST /invitations`. Only the organizer of the meetup may invite; the backend sets `invitedBy`. */
    async invite(meetupId: string | number, inviteeUsername: string): Promise<void> {
        const username = inviteeUsername.trim();
        if (!username) throw new Error("Escribe el nombre de usuario de la persona a invitar.");
        try {
            await postHal("/invitations", {
                invitee: `/users/${username}`,
                meetup: `/meetups/${meetupId}`,
            }, this.authProvider);
        } catch (error) {
            throw inviteError(error, username);
        }
    }

    /** `PATCH /invitations/{id}`. Accepting makes the backend create the participation (CONFIRMED or WAITING). */
    async answer(invitationId: string | number, status: InvitationAnswer): Promise<void> {
        try {
            await patchHal(`/invitations/${invitationId}`, { status }, this.authProvider);
        } catch (error) {
            throw answerError(error);
        }
    }

    /**
     * Invitations the current user received or sent, newest first. `GET /invitations` already
     * returns only those rows (the backend filters by invitee or inviter), but it mixes both
     * directions and sends the people and the meetup as links, so each row is completed here.
     */
    async findMine(username: string): Promise<InvitationItem[]> {
        const resource = await getHal(withQuery("/invitations", { size: 100, sort: "id,desc" }), this.authProvider);
        const rows = getEmbedded<InvitationEntity>(resource, "invitations");
        const items = await Promise.all(rows.map(row => this.toItem(row, username)));
        return items.filter((item): item is InvitationItem => item !== null);
    }

    private async toItem(row: InvitationEntity & Resource, username: string): Promise<InvitationItem | null> {
        const id = String(row.id ?? relationId(row.uri) ?? "");
        if (!id) return null;
        const [invitee, invitedBy, meetup] = await Promise.all([
            this.person(row, "invitee"),
            this.person(row, "invitedBy"),
            this.meetup(row),
        ]);

        // An ADMIN can see every invitation: keep only the ones where this user is a party.
        const direction = invitee?.username === username ? "received"
            : invitedBy?.username === username ? "sent"
            : null;
        if (!direction) return null;

        return {
            id,
            status: row.status ?? "PENDING",
            created: row.created,
            direction,
            invitee,
            invitedBy,
            meetup: meetup ?? { title: "Quedada privada" },
        };
    }

    private async person(row: Resource, rel: "invitee" | "invitedBy"): Promise<InvitationPerson | undefined> {
        try {
            const user = await followLink<UserEntity>(row, rel, this.authProvider);
            const username = user.username ?? relationId(user.uri);
            return username ? { username, displayName: user.displayName } : undefined;
        } catch {
            return undefined;
        }
    }

    /** After declining, a private meetup is no longer readable by the invitee: the card says so. */
    private async meetup(row: Resource): Promise<InvitationItem["meetup"] | undefined> {
        try {
            const meetup = await followLink<MeetupEntity>(row, "meetup", this.authProvider);
            if (!meetup.title) return undefined;
            // Plain object: the item crosses the server/client boundary (HAL resources are class instances).
            return {
                id: meetup.id,
                uri: meetup.uri,
                title: meetup.title,
                startDate: meetup.startDate,
                endDate: meetup.endDate,
                status: meetup.status,
                visibility: meetup.visibility,
            };
        } catch {
            return undefined;
        }
    }
}
