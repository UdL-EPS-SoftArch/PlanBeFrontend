"use client";

import type { ChatMessage } from "@/types/chatMessage";
import { Clock, Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";

interface MessageListProps {
    messages: ChatMessage[];
    currentUserUsername?: string;
    isLoading?: boolean;
    isEmpty?: boolean;
    error?: string;
    onLoadMore?: () => void;
    hasMore?: boolean;
    scrollToBottomRef?: React.RefObject<HTMLDivElement | null>;
}

export function MessageList({
    messages,
    currentUserUsername,
    isLoading,
    isEmpty,
    error,
    onLoadMore,
    hasMore,
    scrollToBottomRef,
}: MessageListProps) {
    const isOwnMessage = (sender?: string) => sender === currentUserUsername;

    if (error) {
        return (
            <div className="flex h-64 items-center justify-center rounded-xl border bg-card p-4 text-center">
                <div className="space-y-2 text-ink-soft">
                    <p className="font-medium">Error al cargar mensajes</p>
                    <p className="text-sm">{error}</p>
                </div>
            </div>
        );
    }

    if (isEmpty && !isLoading) {
        return (
            <div className="flex h-64 items-center justify-center rounded-xl border bg-card p-4 text-center">
                <div className="space-y-2 text-ink-soft">
                    <Clock className="mx-auto size-8 opacity-50" aria-hidden="true" />
                    <p className="font-medium">No hay mensajes aún</p>
                    <p className="text-sm">Sé el primero en escribir algo.</p>
                </div>
            </div>
        );
    }

    return (
        <ScrollArea className="h-[calc(100%-120px)]" data-testid="chat-scrollarea">
            <div
                className="flex flex-col gap-3 p-4"
                role="log"
                aria-live="polite"
                aria-label="Mensajes del chat"
            >
                {hasMore && onLoadMore && (
                    <button
                        onClick={onLoadMore}
                        disabled={isLoading}
                        className="mb-2 mx-auto text-sm font-medium text-primary hover:underline"
                    >
                        {isLoading ? (
                            <Loader2 className="mx-auto size-4 animate-spin" aria-hidden="true" />
                        ) : (
                            "Cargar más mensajes"
                        )}
                    </button>
                )}

                {messages.map((message, index) => (
                    <MessageItem
                        key={chatMessageKey(message)}
                        message={message}
                        isOwn={isOwnMessage(message.sender)}
                        showTime={index === 0 || !sameMinute(message.sentAt, messages[index - 1]?.sentAt)}
                    />
                ))}

                {isLoading && messages.length > 0 && (
                    <div className="flex justify-center py-2">
                        <Loader2 className="size-4 animate-spin text-ink-soft" aria-hidden="true" />
                    </div>
                )}

                <div ref={scrollToBottomRef} />
            </div>
        </ScrollArea>
    );
}

const TIME_ZONE = "Europe/Madrid";

function formatTime(iso: string): string {
    return new Date(iso).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit", timeZone: TIME_ZONE });
}

function formatDate(iso: string): string {
    return new Date(iso).toLocaleDateString("es-ES", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: TIME_ZONE,
    });
}

function MessageItem({
    message,
    isOwn,
    showTime,
}: {
    message: ChatMessage;
    isOwn: boolean;
    showTime: boolean;
}) {
    const time = formatTime(message.sentAt);
    const date = formatDate(message.sentAt);

    return (
        <div
            className={`flex gap-3 ${isOwn ? "flex-row-reverse" : ""}`}
            data-testid={`message-${chatMessageKey(message)}`}
        >
            {!isOwn && (
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary text-xs font-medium">
                    {message.sender?.charAt(0).toUpperCase() ?? "?"}
                </div>
            )}

            <div
                className={`flex max-w-[70%] flex-col ${isOwn ? "items-end" : "items-start"}`}
            >
                {!isOwn && message.sender && (
                    <span className="mb-1 text-xs font-medium text-ink-soft">{message.sender}</span>
                )}

                <div
                    className={`relative rounded-2xl px-4 py-2 ${
                        isOwn
                            ? "bg-primary text-primary-foreground rounded-tr-sm"
                            : "bg-muted text-muted-foreground rounded-tl-sm"
                    }`}
                >
                    <p className="whitespace-pre-wrap break-words">{message.text}</p>
                </div>

                <div className="mt-1 flex items-center gap-1.5 text-[11px] text-ink-soft">
                    {showTime && (
                        <span className="flex items-center gap-1" title={date}>
                            <Clock className="size-3" aria-hidden="true" />
                            {time}
                        </span>
                    )}
                    {isOwn && (
                        <Badge variant="muted" className="text-[10px] px-1.5 py-0.5">
                            Enviado
                        </Badge>
                    )}
                </div>
            </div>

            {isOwn && (
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary text-xs font-medium">
                    {message.sender?.charAt(0).toUpperCase() ?? "?"}
                </div>
            )}
        </div>
    );
}

function chatMessageKey(message: ChatMessage): string {
    return message.id?.toString() ?? message.uri?.split("/").pop() ?? "";
}

function sameMinute(a?: string, b?: string): boolean {
    if (!a || !b) return false;
    const da = new Date(a);
    const db = new Date(b);
    return da.getFullYear() === db.getFullYear() &&
        da.getMonth() === db.getMonth() &&
        da.getDate() === db.getDate() &&
        da.getHours() === db.getHours() &&
        da.getMinutes() === db.getMinutes();
}