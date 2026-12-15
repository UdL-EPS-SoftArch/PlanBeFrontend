"use client";

import { useState } from "react";
import { Send, Loader2, AlertCircle } from "lucide-react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import type { ChatMessageService } from "@/api/chatApi";

interface MessageFormProps {
    meetupId: string | number;
    chatService: ChatMessageService;
    onMessageSent?: () => void;
    disabled?: boolean;
}

export function MessageForm({ meetupId, chatService, onMessageSent, disabled }: MessageFormProps) {
    const [error, setError] = useState<string | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const {
        register,
        handleSubmit,
        reset,
        formState: { errors },
    } = useForm<{ text: string }>({
        mode: "onChange",
    });

    const onSubmit = async (data: { text: string }) => {
        if (!data.text.trim() || isSubmitting) return;

        setError(null);
        setIsSubmitting(true);

        try {
            await chatService.sendMessage(meetupId, data.text.trim());
            reset();
            onMessageSent?.();
        } catch (err) {
            const message = err instanceof Error ? err.message : "Error al enviar el mensaje";
            setError(message);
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
                    {...register("text", {
                        required: "El mensaje no puede estar vacío",
                        maxLength: { value: 2000, message: "El mensaje es demasiado largo (máx. 2000 caracteres)" },
                        pattern: { value: /\S/, message: "El mensaje no puede ser solo espacios" },
                    })}
                    placeholder="Escribe un mensaje..."
                    rows={1}
                    className="flex-1 resize-none min-h-[44px] max-h-[120px]"
                    disabled={isSubmitting || disabled}
                    aria-describedby={errors.text ? "text-error" : undefined}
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
                    disabled={isSubmitting || disabled || !!errors.text}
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
        </form>
    );
}