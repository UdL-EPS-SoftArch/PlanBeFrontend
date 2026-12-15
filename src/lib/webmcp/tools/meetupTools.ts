import { MeetupService } from "@/api/meetupApi";
import { MeetupDetailService } from "@/api/meetupDetailApi";
import type { AuthProvider } from "@/lib/authProvider";
import type { WebMcpTool } from "@/lib/webmcp/registerTools";
import { CATEGORY_IDS } from "@/types/category";
import type { Meetup } from "@/types/meetup";
import type { User } from "@/types/user";
import { errorResult, readString, toMeetupResult } from "./format";

const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 25;

function sameText(a: string | undefined, b: string): boolean {
    return (a ?? "").trim().toLocaleLowerCase("es") === b.trim().toLocaleLowerCase("es");
}

function parseDate(value: string | undefined): Date | undefined {
    if (!value) return undefined;
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? undefined : date;
}

/**
 * `search_meetups`: the backend exposes one search per filter, so the most selective filter goes
 * to the backend (which applies visibility) and the others narrow that list down.
 */
async function searchMeetups(service: MeetupService, input: Record<string, unknown>) {
    const category = readString(input, "category")?.toUpperCase();
    const city = readString(input, "city");
    const fromText = readString(input, "from");
    const from = parseDate(fromText);
    if (fromText && !from) {
        return { ok: false, error: `Fecha no válida: "${fromText}". Usa ISO-8601, p. ej. 2027-01-31. / Invalid date.` };
    }
    const rawLimit = Number(input.limit ?? DEFAULT_LIMIT);
    const limit = Number.isFinite(rawLimit) ? Math.min(MAX_LIMIT, Math.max(1, Math.trunc(rawLimit))) : DEFAULT_LIMIT;

    let meetups: Meetup[];
    if (category) meetups = await service.searchByCategory(category);
    else if (city) meetups = await service.searchByCity(city);
    else if (from) meetups = await service.searchByStartDate(from);
    else meetups = await service.getVisibleMeetups();

    const results = meetups
        .filter(m => !category || (typeof m.category === "string" ? m.category : "").toUpperCase() === category)
        .filter(m => !city || sameText(m.location?.city, city))
        .filter(m => !from || new Date(m.startDate).getTime() >= from.getTime())
        .sort((a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime());

    return { ok: true, total: results.length, meetups: results.slice(0, limit).map(toMeetupResult) };
}

async function meetupDetails(authProvider: AuthProvider, user: User | null, input: Record<string, unknown>) {
    const id = readString(input, "id");
    if (!id || !/^\d+$/.test(id)) return { ok: false, error: "Falta el id numérico de la quedada. / A numeric meetup id is required." };

    if (user) {
        const detail = await new MeetupDetailService(authProvider).load(id, user);
        return {
            ok: true,
            meetup: {
                ...toMeetupResult(detail.meetup),
                description: detail.meetup.description,
                address: detail.meetup.location?.address,
                organizer: detail.organizer?.displayName ?? detail.organizer?.username,
                freeSpots: detail.free,
                isFull: detail.isFull,
                myParticipation: detail.participation?.status ?? null,
                canJoin: detail.permissions.canJoin,
            },
        };
    }

    const meetup = await new MeetupService(authProvider).getMeetupById(id);
    return {
        ok: true,
        meetup: { ...toMeetupResult(meetup), description: meetup.description, address: meetup.location?.address },
        note: "Inicia sesión para ver las plazas libres y apuntarte. / Sign in to see free spots and join.",
    };
}

/** Read-only tools, available with and without a session. */
export function meetupTools(authProvider: AuthProvider, user: User | null): WebMcpTool[] {
    const service = new MeetupService(authProvider);
    return [
        {
            name: "search_meetups",
            title: "Buscar quedadas / Search meetups",
            description:
                "Busca quedadas de PlanBe visibles para el usuario por categoría, ciudad y/o fecha mínima de inicio, " +
                "ordenadas de la más próxima a la más lejana. / Searches PlanBe meetups visible to the user by " +
                "category, city and/or earliest start date, soonest first.",
            inputSchema: {
                type: "object",
                properties: {
                    category: { type: "string", enum: [...CATEGORY_IDS], description: "Categoría / Category" },
                    city: { type: "string", description: "Ciudad, p. ej. Lleida / City, e.g. Lleida" },
                    from: { type: "string", format: "date-time", description: "Empiezan después de esta fecha (ISO-8601) / Start after this date" },
                    limit: { type: "integer", minimum: 1, maximum: MAX_LIMIT, default: DEFAULT_LIMIT },
                },
                additionalProperties: false,
            },
            readOnly: true,
            execute: async input => {
                try {
                    return await searchMeetups(service, input);
                } catch (error) {
                    return errorResult(error);
                }
            },
        },
        {
            name: "get_meetup_details",
            title: "Detalle de una quedada / Meetup details",
            description:
                "Devuelve el detalle de una quedada: fechas, lugar, estado, aforo y, con sesión, plazas libres y si el " +
                "usuario ya participa. / Returns a meetup's details: dates, place, status, capacity and, when signed " +
                "in, free spots and the user's participation.",
            inputSchema: {
                type: "object",
                properties: { id: { type: "string", pattern: "^[0-9]+$", description: "Id de la quedada / Meetup id" } },
                required: ["id"],
                additionalProperties: false,
            },
            readOnly: true,
            execute: async input => {
                try {
                    return await meetupDetails(authProvider, user, input);
                } catch (error) {
                    return errorResult(error);
                }
            },
        },
    ];
}
