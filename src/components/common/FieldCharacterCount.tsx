"use client";

import { useWatch, type Control, type FieldValues, type Path } from "react-hook-form";
import { CharacterCount } from "./CharacterCount";

/**
 * Counter of a react-hook-form text field. It watches the value itself, so typing re-renders only
 * the counter and not the whole form.
 */
export function FieldCharacterCount<T extends FieldValues>({ control, name, id, limit, className }: {
    control: Control<T>;
    name: Path<T>;
    id: string;
    limit: number;
    className?: string;
}) {
    const value: unknown = useWatch({ control, name });
    return <CharacterCount id={id} length={typeof value === "string" ? value.length : 0} limit={limit} className={className} />;
}
