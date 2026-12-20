import { cn } from "@/lib/utils";

/** "120 / 500" below a long text field. Link it from the field with `aria-describedby={id}`. */
export function CharacterCount({ id, length, limit, className }: {
    id: string;
    length: number;
    limit: number;
    className?: string;
}) {
    return (
        <p id={id} data-testid={id} className={cn("text-xs", length > limit ? "text-destructive" : "text-ink-soft", className)}>
            {length} / {limit}
        </p>
    );
}
