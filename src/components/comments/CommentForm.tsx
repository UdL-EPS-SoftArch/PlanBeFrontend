"use client";

import { useState } from "react";
import { useForm, useWatch, type SubmitHandler } from "react-hook-form";
import { Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { getErrorMessage, HalError } from "@/lib/errors";
import { COMMENT_MAX_LENGTH } from "@/types/comment";

type CommentFormValues = { text: string };

/** New comment form. `onSubmit` posts it; the form clears itself when it succeeds. */
export function CommentForm({ onSubmit }: { onSubmit: (text: string) => Promise<void> }) {
    const [error, setError] = useState<string | null>(null);
    const {
        register,
        handleSubmit,
        reset,
        control,
        formState: { errors, isSubmitting },
    } = useForm<CommentFormValues>({ defaultValues: { text: "" } });
    const length = useWatch({ control, name: "text" })?.length ?? 0;

    const submit: SubmitHandler<CommentFormValues> = async ({ text }) => {
        setError(null);
        try {
            await onSubmit(text.trim());
            reset({ text: "" });
        } catch (err) {
            setError(err instanceof HalError ? err.fieldMessage("text") ?? getErrorMessage(err) : getErrorMessage(err));
        }
    };

    const fieldError = errors.text?.message;

    return (
        <form onSubmit={handleSubmit(submit)} noValidate className="flex flex-col gap-2" data-testid="comment-form">
            <Label htmlFor="comment-text">Escribe un comentario</Label>
            <Textarea
                id="comment-text"
                rows={3}
                maxLength={COMMENT_MAX_LENGTH}
                placeholder="Pregunta algo o comparte detalles con el resto…"
                aria-invalid={!!fieldError}
                aria-describedby="comment-text-help"
                {...register("text", {
                    validate: value => value.trim().length > 0 || "El comentario no puede estar vacío.",
                    maxLength: {
                        value: COMMENT_MAX_LENGTH,
                        message: `El comentario no puede superar los ${COMMENT_MAX_LENGTH} caracteres.`,
                    },
                })}
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
                <p id="comment-text-help" className={length > COMMENT_MAX_LENGTH ? "text-xs text-destructive" : "text-xs text-ink-soft"}>
                    {length} / {COMMENT_MAX_LENGTH}
                </p>
                <Button type="submit" data-testid="submit-comment" disabled={isSubmitting}>
                    <Send aria-hidden="true" /> {isSubmitting ? "Publicando…" : "Publicar"}
                </Button>
            </div>
            {(fieldError || error) && (
                <p role="alert" data-testid="comment-form-error" className="text-sm text-destructive">
                    {fieldError ?? error}
                </p>
            )}
        </form>
    );
}
