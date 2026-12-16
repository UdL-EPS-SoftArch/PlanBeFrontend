import { MeetupService } from "@/api/meetupApi";
import { ParticipationService } from "@/api/participationApi";
import { RecommendationService } from "@/api/recommendationApi";
import type { AuthProvider } from "@/lib/authProvider";
import type { WebMcpTool } from "@/lib/webmcp/registerTools";
import type { Meetup } from "@/types/meetup";
import type { User } from "@/types/user";
import { LOGIN_REQUIRED, errorResult, readString, toMeetupResult } from "./format";

/**
 * Asks the user, in PlanBe's own UI, whether the agent may join `meetup` on their behalf.
 * Resolves `false` if they decline or close the dialog.
 */
export type ConfirmJoin = (meetup: Meetup) => Promise<boolean>;

/**
 * Tools that need a session. They are only registered while a user is signed in; if the session
 * disappears mid-call the backend answers 401 and the agent gets a clear "sign in" error.
 * None of them is destructive: leaving or cancelling stays in the UI.
 */
export function sessionTools(authProvider: AuthProvider, user: User, confirmJoin: ConfirmJoin): WebMcpTool[] {
    return [
        {
            name: "get_recommended_meetups",
            title: "Quedadas recomendadas / Recommended meetups",
            description:
                "Quedadas públicas y abiertas en la ciudad del usuario que encajan con sus intereses. Si el perfil no " +
                "tiene ciudad o intereses, indica qué falta. / Public, open meetups in the user's city matching their " +
                "interests; if the profile lacks a city or interests, says what is missing.",
            inputSchema: {
                type: "object",
                properties: { limit: { type: "integer", minimum: 1, maximum: 25, default: 10 } },
                additionalProperties: false,
            },
            readOnly: true,
            execute: async input => {
                const limit = Math.min(25, Math.max(1, Math.trunc(Number(input.limit ?? 10)) || 10));
                const result = await new RecommendationService(authProvider).load(user, limit);
                switch (result.kind) {
                    case "ready":
                        return { ok: true, city: result.city, total: result.total, meetups: result.meetups.map(toMeetupResult) };
                    case "incomplete-profile":
                        return {
                            ok: false,
                            missing: result.missing,
                            error: "Completa tu perfil (ciudad e intereses) en /me para recibir recomendaciones. / Add a city and interests to your profile.",
                        };
                    default:
                        return { ok: false, error: result.message };
                }
            },
        },
        {
            name: "list_my_participations",
            title: "Mis participaciones / My participations",
            description:
                "Quedadas en las que participa el usuario, con su estado (CONFIRMED, WAITING o CANCELLED). / Meetups " +
                "the user takes part in, with their status (CONFIRMED, WAITING or CANCELLED).",
            inputSchema: { type: "object", properties: {}, additionalProperties: false },
            readOnly: true,
            execute: async () => {
                try {
                    const items = await new ParticipationService(authProvider).findMyParticipations();
                    return {
                        ok: true,
                        participations: items.map(item => ({
                            status: item.participation.status,
                            joinedAt: item.participation.joinedAt,
                            meetup: toMeetupResult(item.meetup),
                        })),
                    };
                } catch (error) {
                    return errorResult(error);
                }
            },
        },
        {
            name: "join_meetup",
            title: "Apuntarse a una quedada / Join a meetup",
            description:
                "Apunta al usuario a una quedada. Antes de enviar nada, PlanBe pide confirmación al usuario en " +
                "pantalla. Devuelve CONFIRMED si hay plaza o WAITING si entra en lista de espera. / Joins the user to " +
                "a meetup after they confirm on screen. Returns CONFIRMED, or WAITING when the meetup is full.",
            inputSchema: {
                type: "object",
                properties: { id: { type: "string", pattern: "^[0-9]+$", description: "Id de la quedada / Meetup id" } },
                required: ["id"],
                additionalProperties: false,
            },
            readOnly: false,
            execute: async input => {
                const id = readString(input, "id");
                if (!id || !/^\d+$/.test(id)) return { ok: false, error: "Falta el id numérico de la quedada. / A numeric meetup id is required." };
                if (!await authProvider.getAuth()) return LOGIN_REQUIRED;
                try {
                    const meetup = await new MeetupService(authProvider).getMeetupById(id);
                    if (!await confirmJoin(meetup)) {
                        return { ok: false, cancelled: true, error: "El usuario no ha confirmado. / The user declined." };
                    }
                    const status = await new ParticipationService(authProvider).join(id);
                    return {
                        ok: true,
                        status: status ?? "CONFIRMED",
                        message: status === "WAITING"
                            ? "La quedada está completa: el usuario está en la lista de espera. / Full: the user is on the waiting list."
                            : "El usuario se ha apuntado. / The user has joined.",
                        meetup: toMeetupResult(meetup),
                    };
                } catch (error) {
                    return errorResult(error);
                }
            },
        },
    ];
}
