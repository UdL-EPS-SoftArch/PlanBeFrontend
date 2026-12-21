/** A field-level validation error as returned by Spring Data REST (`RepositoryConstraintViolationExceptionMessage`). */
export type FieldError = {
    entity?: string;
    property?: string;
    invalidValue?: unknown;
    message: string;
};

/**
 * Error thrown by `src/api/halClient.ts` whenever the backend answers with a non-2xx status.
 * It carries the HTTP status, the human readable message sent by the backend and, for 400
 * responses, the list of field errors so forms can show them next to each input.
 */
export class HalError extends Error {
    readonly status: number;
    readonly fieldErrors: FieldError[];
    readonly body: unknown;

    constructor(status: number, message: string, fieldErrors: FieldError[] = [], body?: unknown) {
        super(message);
        this.name = "HalError";
        this.status = status;
        this.fieldErrors = fieldErrors;
        this.body = body;
    }

    /** Message for one form field (`property` in Spring Data REST errors), if any. */
    fieldMessage(property: string): string | undefined {
        return this.fieldErrors.find(e => e.property === property)?.message;
    }
}

const DEFAULT_MESSAGES: Record<number, string> = {
    400: "Revisa los datos del formulario.",
    401: "Tienes que iniciar sesión.",
    403: "No tienes permiso para hacer esto.",
    404: "No hemos encontrado lo que buscas.",
    // A 409 without a message is a business rule (cancelled meetup, already joined…), not a duplicate.
    409: "Ahora no se puede hacer esta acción. Recarga la página para ver el estado actual.",
    500: "El servidor ha tenido un problema. Inténtalo de nuevo en un momento.",
};

/**
 * Database errors reach us as raw SQL ("could not execute statement [Unique index…") or as short
 * English messages from the backend's `DataIntegrityHandler`. First match wins, so the generic
 * "could not commit changes" only applies when nothing more specific is known.
 */
const DATABASE_MESSAGES: [RegExp, string][] = [
    [/unique (index|constraint)|duplicate key/i, "Ya existe un elemento con esos datos."],
    [/referential integrity|foreign key/i, "No se puede completar porque hay otros datos relacionados con este elemento."],
    [/a text is longer than allowed/i, "Hay algún texto demasiado largo. Acórtalo e inténtalo de nuevo."],
    [/a number is out of the allowed range/i, "Hay algún número fuera del rango permitido."],
    [/a required value is missing/i, "Falta algún dato obligatorio."],
    [/^a value is not valid$/i, "Hay algún dato que no es válido."],
    [/could not (commit changes|execute)/i, "No se ha podido guardar. Revisa que los textos no sean demasiado largos."],
];

/** Every message of a Spring Data REST `ExceptionMessage`, which nests the original error in `cause`. */
function messageChain(body: unknown): string {
    const messages: string[] = [];
    let current = body;
    for (let depth = 0; depth < 10 && current && typeof current === "object"; depth++) {
        const { message, cause } = current as { message?: unknown; cause?: unknown };
        if (typeof message === "string") messages.push(message);
        current = cause;
    }
    return messages.join("\n");
}

function databaseMessage(body: unknown): string | undefined {
    const text = messageChain(body);
    return DATABASE_MESSAGES.find(([pattern]) => pattern.test(text))?.[1];
}

/**
 * Builds a `HalError` from a failed `fetch` response, reading `message`/`errors` from the body.
 * Database errors are translated here so that no caller can show raw SQL; `body` keeps the original.
 */
export async function toHalError(res: Response): Promise<HalError> {
    let body: unknown = undefined;
    try {
        const text = await res.text();
        body = text ? JSON.parse(text) : undefined;
    } catch {
        body = undefined;
    }
    const data = (body ?? {}) as { message?: unknown; errors?: unknown; error?: unknown };
    const fieldErrors: FieldError[] = Array.isArray(data.errors)
        ? (data.errors as FieldError[]).filter(e => e && typeof e.message === "string")
        : [];
    const message =
        fieldErrors.map(e => e.message).join(" ") ||
        databaseMessage(body) ||
        (typeof data.message === "string" && data.message) ||
        DEFAULT_MESSAGES[res.status] ||
        (typeof data.error === "string" && data.error) ||
        `Error ${res.status}`;
    return new HalError(res.status, message, fieldErrors, body);
}

/** User-facing message for anything caught in a `try/catch` around a service call. */
export function getErrorMessage(error: unknown, fallback = "Algo ha ido mal. Inténtalo de nuevo."): string {
    if (error instanceof HalError) {
        // Spring Security returns "Access Denied"/"Forbidden" in English; keep the UI consistent.
        if (error.status === 403 && /access denied|forbidden/i.test(error.message)) {
            return DEFAULT_MESSAGES[403];
        }
        if (/does not meet age requirements/i.test(error.message)) {
            return "No cumples los requisitos de edad de la quedada.";
        }
        if (/does not meet gender requirements/i.test(error.message)) {
            return "No cumples los requisitos de género de la quedada.";
        }
        return error.message;
    }
    if (error instanceof TypeError) return "No se puede conectar con el servidor.";
    if (error instanceof Error && error.message) return error.message;
    return fallback;
}
