/**
 * Validation message under a form field. Link it to the input with `aria-describedby={id}` and
 * set `aria-invalid` on the input so screen readers announce the error with the field.
 */
export function FieldMessage({ id, message }: { id: string; message?: string }) {
    if (!message) return null;
    return (
        <p id={id} role="alert" className="mt-1.5 text-sm text-destructive">
            {message}
        </p>
    );
}
