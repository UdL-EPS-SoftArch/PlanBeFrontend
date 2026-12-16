import type { MeetupEntity, TargetGender } from "@/types/meetup";
import type { UserEntity } from "@/types/user";

/** Personal data the backend exposes to the signed-in user through `GET /identity`. */
export type ViewerProfile = {
    age?: number;
    gender?: TargetGender;
};

export type JoinEligibility = {
    eligible: boolean;
    reason?: string;
    /** Requirements the viewer does not meet, in the order they were checked. */
    failed?: ("age" | "gender")[];
};

/**
 * Message for a 403 on `POST /participations` when the viewer misses a restriction: the backend
 * hides its reason ("User does not meet … requirements") in the response body.
 */
export function restrictionErrorMessage(eligibility: JoinEligibility): string | undefined {
    if (eligibility.eligible || !eligibility.failed?.length) return undefined;
    return eligibility.failed[0] === "age"
        ? "No cumples los requisitos de edad de la quedada."
        : "No cumples los requisitos de género de la quedada.";
}

/** Spanish audience labels shared by the detail page and the pre-join warning. */
export const TARGET_GENDER_LABELS: Record<TargetGender, string> = {
    MALE: "hombres",
    FEMALE: "mujeres",
    NON_BINARY: "personas no binarias",
    UNDISCLOSED: "personas que prefieren no decirlo",
};

function ageFromBirthDate(birthDate: string | undefined): number | undefined {
    if (!birthDate) return undefined;
    const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthDate);
    if (!parts) return undefined;
    const year = Number(parts[1]);
    const month = Number(parts[2]);
    const day = Number(parts[3]);
    const today = new Date();
    let age = today.getFullYear() - year;
    if (today.getMonth() + 1 < month || (today.getMonth() + 1 === month && today.getDate() < day)) age--;
    return Number.isFinite(age) && age >= 0 ? age : undefined;
}

/** Reads only self-visible fields; `showPersonalData=false` still exposes them to the owner. */
export function viewerProfile(user: UserEntity): ViewerProfile {
    return {
        age: typeof user.age === "number" ? user.age : ageFromBirthDate(user.birthDate),
        gender: user.gender,
    };
}

/** Human-readable explanation shown on the meetup detail page. */
export function meetupRestrictionLines(meetup: MeetupEntity): string[] {
    const { minAge, maxAge } = meetup;
    if (minAge !== undefined && maxAge !== undefined) {
        const range = minAge === maxAge
            ? `${minAge} años`
            : `entre ${minAge} y ${maxAge} años`;
        return [`Edad: ${range}.`, genderLine(meetup.targetGender)].filter(Boolean) as string[];
    }
    if (minAge !== undefined) return [`Edad: al menos ${minAge} años.`, genderLine(meetup.targetGender)].filter(Boolean) as string[];
    if (maxAge !== undefined) return [`Edad: como máximo ${maxAge} años.`, genderLine(meetup.targetGender)].filter(Boolean) as string[];
    const gender = genderLine(meetup.targetGender);
    return gender ? [gender] : ["Sin restricciones de edad ni género."];
}

function genderLine(targetGender: TargetGender | undefined): string | undefined {
    if (!targetGender) return undefined;
    return `Género: solo ${TARGET_GENDER_LABELS[targetGender] ?? targetGender.toLowerCase()}.`;
}

/**
 * Mirrors `ParticipationEventHandler` so the UI can warn before the request. The backend remains
 * authoritative: this check never hides the join action, it only explains why it will be rejected.
 */
export function checkJoinEligibility(meetup: MeetupEntity, viewer: ViewerProfile): JoinEligibility {
    const reasons: string[] = [];
    const failed: ("age" | "gender")[] = [];
    const { minAge, maxAge, targetGender } = meetup;

    if (minAge !== undefined && (viewer.age === undefined || viewer.age < minAge)) {
        const known = viewer.age === undefined
            ? "No hemos podido comprobar tu edad"
            : `Tienes ${viewer.age} años`;
        reasons.push(`No cumples el requisito de edad: ${known}; esta quedada requiere al menos ${minAge} años.`);
        failed.push("age");
    }
    if (maxAge !== undefined && (viewer.age === undefined || viewer.age > maxAge)) {
        const known = viewer.age === undefined
            ? "No hemos podido comprobar tu edad"
            : `Tienes ${viewer.age} años`;
        reasons.push(`No cumples el requisito de edad: ${known}; el máximo es ${maxAge} años.`);
        if (!failed.includes("age")) failed.push("age");
    }
    if (targetGender) {
        const label = TARGET_GENDER_LABELS[targetGender] ?? targetGender.toLowerCase();
        if (viewer.gender !== targetGender) {
            const known = viewer.gender === undefined
                ? "No hemos podido comprobar tu género"
                : "Tu género no coincide";
            reasons.push(`No cumples el requisito de género: ${known}; esta quedada es solo para ${label}.`);
            failed.push("gender");
        }
    }

    return reasons.length === 0
        ? { eligible: true }
        : { eligible: false, reason: reasons.join(" "), failed };
}
