"use client";

import { useState } from "react";
import { Send, Loader2, AlertCircle } from "lucide-react";
import { useForm, useWatch } from "react-hook-form";
import { CharacterCount } from "@/components/common/CharacterCount";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { getErrorMessage } from "@/lib/errors";
import { maxLengthRule, TEXT_LIMITS } from "@/lib/textLimits";
import type { ChatMessageService } from "@/api/chatApi";

interface MessageFormProps {
    meetupId: string | number;
    chatService: ChatMessageService;
    onMessageSent?: () => void;
}

export function MessageForm({ meetupId, chatService, onMessageSent }: MessageFormProps) {
    const [error, setError] = useState<string | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const {
        register,
        handleSubmit,
        reset,
        control,
        formState: { errors },
    } = useForm<{ text: string }>({
        mode: "onChange",
    });
    const length = useWatch({ control, name: "text" })?.length ?? 0;

    const onSubmit = async (data: { text: string }) => {
        if (!data.text.trim() || isSubmitting) return;

        setError(null);
        setIsSubmitting(true);

        try {
            await chatService.sendMessage(meetupId, data.text.trim());
            reset();
            onMessageSent?.();
        } catch (err) {
            setError(getErrorMessage(err, "Error al enviar el mensaje"));
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <form onSubmit={handleSubmit(onSubmit)} className="border-t p-4" data-testid="message-form">
            {error && (
                <div
                    className="mb-3 flex items-center gap-2 rounded-lg bg-destructive/10 p-3 text-sm text-destructive"
                    role="alert"
                    data-testid="send-error"
                >
                    <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
                    <span>{error}</span>
                </div>
            )}

            <div className="flex gap-2">
                <Label htmlFor="message-text" className="sr-only">
                    Escribe tu mensaje
                </Label>
                <Textarea
                    id="message-text"
                    maxLength={TEXT_LIMITS.chatMessage}
                    {...register("text", {
                        required: "El mensaje no puede estar vacío",
                        maxLength: maxLengthRule(TEXT_LIMITS.chatMessage),
                        pattern: { value: /\S/, message: "El mensaje no puede ser solo espacios" },
                    })}
                    placeholder="Escribe un mensaje..."
                    rows={1}
                    className="flex-1 resize-none min-h-[44px] max-h-[120px]"
                    disabled={isSubmitting}
                    aria-describedby={errors.text ? "text-error" : "message-count"}
                    data-testid="message-input"
                />
                {errors.text && (
                    <p id="text-error" className="sr-only" role="alert">
                        {errors.text.message}
                    </p>
                )}

                <Button
                    type="submit"
                    size="icon"
                    disabled={isSubmitting || !!errors.text}
                    aria-label={isSubmitting ? "Enviando..." : "Enviar mensaje"}
                    data-testid="send-button"
                >
                    {isSubmitting ? (
                        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                    ) : (
                        <Send className="size-4" aria-hidden="true" />
                    )}
                </Button>
            </div>
            <CharacterCount id="message-count" length={length} limit={TEXT_LIMITS.chatMessage} className="mt-1" />
        </form>
    );
}