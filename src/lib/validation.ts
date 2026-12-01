import { HalError } from "@/lib/errors";

/** Every form field that can receive a backend validation message. */
export type MeetupFieldName =
    | "title"
    | "description"
    | "category"
    | "visibility"
    | "status"
    | "startDate"
    | "endDate"
    | "capacity"
    | "group"
    | "locationName"
    | "locationAddress"
    | "locationCity"
    | "latitude"
    | "longitude"
    | "minAge"
    | "maxAge"
    | "targetGender"
    | "price"
    | "recurrence"
    | "recurrenceEnd"
    | "tags";

/** Minimal subset needed by the client-side validators. */
export type MeetupValidationValues = {
    startDate?: string;
    endDate?: string;
    capacity?: number | string;
    minAge?: number | string;
    maxAge?: number | string;
    price?: number | string;
    recurrenceEnd?: string;
};

export type MeetupValidationErrors = Partial<Record<"startDate" | "endDate" | "capacity" | "minAge" | "maxAge" | "price" | "recurrenceEnd", string>>;

/**
 * `datetime-local` gives `2027-01-15T10:00`; the backend expects an ISO-8601 instant.
 * We interpret the picker value as UTC so the E2E suite is independent of the browser timezone.
 */
export function toIsoInstant(value: string | undefined | null): string | undefined {
    const trimmed = value?.trim();
    if (!trimmed) return undefined;
    const local = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2})(?::\d{2})?$/.exec(trimmed);
    const candidate = local ? `${local[1]}:00Z` : trimmed;
    const time = Date.parse(candidate);
    return Number.isNaN(time) ? undefined : new Date(time).toISOString();
}

/** Inverse of `toIsoInstant`: ISO instant → the value expected by a `datetime-local` input (UTC). */
export function toDateTimeLocal(value: string | undefined | null): string {
    if (!value?.trim()) return "";
    const time = Date.parse(value);
    return Number.isNaN(time) ? "" : new Date(time).toISOString().slice(0, 16);
}

export function optionalNumber(value: number | string | undefined | null): number | undefined {
    if (value === undefined || value === null || value === "") return undefined;
    const parsed = typeof value === "number" ? value : Number(value);
    return Number.isFinite(parsed) ? parsed : undefined;
}

/**
 * Client-side rules required by the creation issue: both dates are mandatory, the start must be
 * in the future, the end must be after the start and capacity must be at least one.
 */
export function validateMeetupValues(values: MeetupValidationValues, now: Date = new Date()): MeetupValidationErrors {
    const errors: MeetupValidationErrors = {};
    const start = toIsoInstant(values.startDate);
    const end = toIsoInstant(values.endDate);

    if (!values.startDate?.trim()) {
        errors.startDate = "La fecha de inicio es obligatoria.";
    } else if (!start) {
        errors.startDate = "Introduce una fecha de inicio válida.";
    } else if (Date.parse(start) <= now.getTime()) {
        errors.startDate = "La fecha de inicio debe ser futura.";
    }

    if (!values.endDate?.trim()) {
        errors.endDate = "La fecha de fin es obligatoria.";
    } else if (!end) {
        errors.endDate = "Introduce una fecha de fin válida.";
    } else if (start && Date.parse(end) <= Date.parse(start)) {
        errors.endDate = "La fecha de fin debe ser posterior a la de inicio.";
    }

    const recurrenceEnd = values.recurrenceEnd?.trim();
    if (recurrenceEnd) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(recurrenceEnd)) {
            errors.recurrenceEnd = "Introduce una fecha válida.";
        } else if (start && recurrenceEnd < start.slice(0, 10)) {
            errors.recurrenceEnd = "La última fecha de repetición no puede ser anterior al inicio.";
        }
    }

    const capacity = optionalNumber(values.capacity);
    if (capacity === undefined || !Number.isInteger(capacity) || capacity < 1) {
        errors.capacity = "El aforo debe ser al menos 1.";
    }

    const rawPrice = values.price;
    if (rawPrice !== undefined && rawPrice !== null && rawPrice !== "") {
        const price = typeof rawPrice === "number" ? rawPrice : Number(rawPrice);
        if (!Number.isFinite(price)) {
            errors.price = "Introduce un precio válido.";
        } else if (price < 0) {
            errors.price = "El precio no puede ser negativo.";
        }
    }

    const minAge = optionalNumber(values.minAge);
    const maxAge = optionalNumber(values.maxAge);
    if (minAge !== undefined && (!Number.isInteger(minAge) || minAge < 0)) {
        errors.minAge = "La edad mínima debe ser un número entero positivo.";
    }
    if (maxAge !== undefined && (!Number.isInteger(maxAge) || maxAge < 0)) {
        errors.maxAge = "La edad máxima debe ser un número entero positivo.";
    } else if (minAge !== undefined && maxAge !== undefined && minAge > maxAge) {
        errors.maxAge = "La edad mínima no puede ser mayor que la máxima.";
    }

    return errors;
}

/** react-hook-form validator for the start date. */
export function validateStartDate(value: string | undefined): string | true {
    return validateMeetupValues({ startDate: value }).startDate ?? true;
}

/** react-hook-form validator for the end date; it needs the current start date. */
export function validateEndDate(value: string | undefined, values: MeetupValidationValues): string | true {
    return validateMeetupValues({ ...values, endDate: value }).endDate ?? true;
}

/** react-hook-form validator for capacity. */
export function validateCapacity(value: number | string | undefined): string | true {
    const message = validateMeetupValues({ capacity: value }).capacity;
    return message ?? true;
}

/** react-hook-form validator for the optional price: empty means free, negatives are rejected. */
export function validatePrice(value: number | string | undefined): string | true {
    return validateMeetupValues({ price: value }).price ?? true;
}

/** react-hook-form validator for the last recurrence date against the start date. */
export function validateRecurrenceEnd(value: string | undefined, values: MeetupValidationValues): string | true {
    return validateMeetupValues({ ...values, recurrenceEnd: value }).recurrenceEnd ?? true;
}

/** react-hook-form validator for the optional minimum age. */
export function validateMinAge(value: number | string | undefined): string | true {
    return validateMeetupValues({ minAge: value }).minAge ?? true;
}

/** react-hook-form validator for the optional age range. */
export function validateAgeRange(value: number | string | undefined, values: MeetupValidationValues): string | true {
    return validateMeetupValues({ ...values, maxAge: value }).maxAge ?? true;
}

/** Backend bean-validation properties do not always match the form field names. */
const FIELD_ALIASES: Record<string, MeetupFieldName> = {
    endDateAfterStartDate: "endDate",
    isEndDateAfterStartDate: "endDate",
    recurrenceEndWithRecurrence: "recurrenceEnd",
    isRecurrenceEndWithRecurrence: "recurrenceEnd",
    recurrenceEndAfterStartDate: "recurrenceEnd",
    isRecurrenceEndAfterStartDate: "recurrenceEnd",
    ageRangeValid: "maxAge",
    isAgeRangeValid: "maxAge",
    "location.name": "locationName",
    "location.address": "locationAddress",
    "location.city": "locationCity",
    "location.latitude": "latitude",
    "location.longitude": "longitude",
};

const FRIENDLY_MESSAGES: Record<string, string> = {
    "startDate must be a future date": "La fecha de inicio debe ser futura.",
    "endDate must be after startDate": "La fecha de fin debe ser posterior a la de inicio.",
    "minAge must be less than or equal to maxAge": "La edad mínima no puede ser mayor que la máxima.",
    "a GROUP meetup must belong to a group": "Una quedada de grupo debe pertenecer a un grupo.",
    "a meetup that belongs to a group must have GROUP visibility":
        "Una quedada de grupo debe tener visibilidad «Del grupo».",
    "must be greater than or equal to 1": "El aforo debe ser al menos 1.",
    "must be greater than or equal to 0.0": "El precio no puede ser negativo.",
    "recurrenceEnd must not be before the start date": "La última fecha de repetición no puede ser anterior al inicio.",
};

function friendlyMessage(message: string): string {
    return FRIENDLY_MESSAGES[message] ?? message;
}

/**
 * Maps a failed backend response to form fields. `ResponseStatusException` errors have no
 * `errors` array, so common messages are also matched by the field name they mention.
 */
export function backendFieldMessages(error: unknown): Partial<Record<MeetupFieldName, string>> {
    if (!(error instanceof HalError)) return {};
    const messages: Partial<Record<MeetupFieldName, string>> = {};

    for (const fieldError of error.fieldErrors) {
        const property = fieldError.property ?? "";
        const field = FIELD_ALIASES[property] ?? (property as MeetupFieldName);
        if (field && !messages[field]) messages[field] = friendlyMessage(fieldError.message);
    }

    if (Object.keys(messages).length === 0) {
        const text = error.message.toLowerCase();
        const candidates: MeetupFieldName[] = [
            "startDate", "endDate", "capacity", "price", "group", "visibility", "title",
            "minAge", "maxAge", "targetGender",
        ];
        const field = candidates.find(name => text.includes(name.toLowerCase()));
        if (field) messages[field] = friendlyMessage(error.message);
    }

    return messages;
}
