"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { Loader2, MessageSquare } from "lucide-react";
import { MessageList } from "./MessageList";
import { MessageForm } from "./MessageForm";
import type { ChatMessageService } from "@/api/chatApi";
import type { ChatMessage } from "@/types/chatMessage";
import type { ChatMessagePage } from "@/types/chatMessage";

const POLL_INTERVAL = 5000; // 5 seconds
const MAX_MESSAGES = 100; // Limit local messages to prevent memory issues

interface ChatPanelProps {
    meetupId: string | number;
    chatService: ChatMessageService;
    canChat: boolean;
    currentUserUsername?: string;
}

export function ChatPanel({ meetupId, chatService, canChat, currentUserUsername }: ChatPanelProps) {
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [isPolling, setIsPolling] = useState(false);
    const [hasMore, setHasMore] = useState(false);
    const [page, setPage] = useState(0);
    const [isConnected, setIsConnected] = useState(true);

    const pollIntervalRef = useRef<NodeJS.Timeout | null>(null);
    const scrollToBottomRef = useRef<HTMLDivElement>(null);
    const isMountedRef = useRef(true);
    const isPollingRef = useRef(false);

    // Scroll to bottom when new messages arrive
    const scrollToBottom = useCallback(() => {
        scrollToBottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }, []);

    const mergeMessages = useCallback((current: ChatMessage[], incoming: ChatMessage[]) => {
        const byId = new Map<string, ChatMessage>();
        for (const msg of [...current, ...incoming]) {
            byId.set(chatMessageKey(msg), msg);
        }
        return Array.from(byId.values())
            .sort((a, b) => a.sentAt.localeCompare(b.sentAt) || numericId(a) - numericId(b))
            .slice(-MAX_MESSAGES);
    }, []);

    // Load initial or older messages; findByMeetupId is ASC, so start from the last page.
    const loadMessages = useCallback(async (pageNum?: number, append = false) => {
        if (!isMountedRef.current) return;

        try {
            setError(null);
            if (!append) setIsLoading(true);

            const result: ChatMessagePage = pageNum === undefined
                ? await chatService.getLatestMessagesPage(meetupId, 50)
                : await chatService.getMessagesPage(meetupId, pageNum, 50);
            const newMessages = result.items;

            if (!isMountedRef.current) return;

            setMessages(prev => append
                ? mergeMessages(newMessages, prev)
                : mergeMessages([], newMessages));

            setHasMore(!!result.links.prev);
            setPage(result.page?.number ?? 0);
            setIsConnected(true);
        } catch (err) {
            if (!isMountedRef.current) return;
            const message = err instanceof Error ? err.message : "Error al cargar mensajes";
            setError(message);
            setIsConnected(false);
        } finally {
            if (isMountedRef.current) {
                setIsLoading(false);
            }
        }
    }, [chatService, meetupId, mergeMessages]);

    // Poll the existing findByMeetupId endpoint, deduplicating by id.
    const pollForMessages = useCallback(async () => {
        if (!isMountedRef.current || isPollingRef.current) return;

        isPollingRef.current = true;
        setIsPolling(true);
        try {
            const result = await chatService.getLatestMessagesPage(meetupId, 50);
            if (!isMountedRef.current) return;

            if (result.items.length > 0) {
                setMessages(prev => mergeMessages(prev, result.items));
            }
            setIsConnected(true);
        } catch (err) {
            if (!isMountedRef.current) return;
            setIsConnected(false);
            console.warn("Chat polling failed:", err);
        } finally {
            isPollingRef.current = false;
            if (isMountedRef.current) {
                setIsPolling(false);
            }
        }
    }, [chatService, meetupId, mergeMessages]);

    // Start/stop polling
    const startPolling = useCallback(() => {
        if (pollIntervalRef.current) return;
        pollIntervalRef.current = setInterval(pollForMessages, POLL_INTERVAL);
        // Initial poll
        pollForMessages();
    }, [pollForMessages]);

    const stopPolling = useCallback(() => {
        if (pollIntervalRef.current) {
            clearInterval(pollIntervalRef.current);
            pollIntervalRef.current = null;
        }
    }, []);

    // Handle new message sent
    const handleMessageSent = useCallback(() => {
        // Immediately poll for the new message
        pollForMessages();
    }, [pollForMessages]);

    // Load more older messages
    const loadMore = useCallback(() => {
        if (!hasMore || isLoading) return;
        loadMessages(page - 1, true);
    }, [hasMore, isLoading, page, loadMessages]);

    // Visibility change handler
    useEffect(() => {
        const handleVisibilityChange = () => {
            if (document.visibilityState === "visible") {
                startPolling();
            } else {
                stopPolling();
            }
        };

        document.addEventListener("visibilitychange", handleVisibilityChange);
        return () => document.removeEventListener("visibilitychange", handleVisibilityChange);
    }, [startPolling, stopPolling]);

    // Mount/unmount
    useEffect(() => {
        isMountedRef.current = true;

        async function init() {
            await loadMessages(undefined, false);
            if (isMountedRef.current) {
                startPolling();
            }
        }

        init();

        return () => {
            isMountedRef.current = false;
            stopPolling();
        };
    }, [loadMessages, startPolling, stopPolling]);

    // Scroll to bottom when messages change
    useEffect(() => {
        if (messages.length > 0) {
            scrollToBottom();
        }
    }, [messages.length, scrollToBottom]);

    if (!canChat) {
        return (
            <div className="flex h-full flex-col items-center justify-center rounded-xl border bg-card p-8 text-center">
                <MessageSquare className="mb-4 size-12 text-ink-soft" aria-hidden="true" />
                <h3 className="font-display text-lg font-semibold">Chat no disponible</h3>
                <p className="mt-2 text-sm text-ink-soft">
                    El chat solo está disponible para las personas con plaza confirmada en esta quedada.
                </p>
            </div>
        );
    }

    return (
        <div className="flex h-[600px] flex-col rounded-xl border bg-card overflow-hidden" data-testid="chat-panel">
            {/* Header */}
            <div className="flex items-center justify-between border-b px-4 py-3">
                <div className="flex items-center gap-2">
                    <MessageSquare className="size-5" aria-hidden="true" />
                    <h2 className="font-display text-lg font-semibold">Chat de la quedada</h2>
                </div>
                <div className="flex items-center gap-2">
                    <span
                        className={`flex h-2 w-2 rounded-full ${isConnected ? "bg-success" : "bg-destructive"}`}
                        aria-label={isConnected ? "Conectado" : "Desconectado"}
                    />
                    <span className="text-xs text-ink-soft">
                        {isConnected ? "En vivo" : "Reintentando..."}
                    </span>
                    {isPolling && (
                        <Loader2 className="size-4 animate-spin text-ink-soft" aria-hidden="true" />
                    )}
                </div>
            </div>

            {/* Messages */}
            <MessageList
                messages={messages}
                currentUserUsername={currentUserUsername}
                isLoading={isLoading}
                isEmpty={messages.length === 0 && !isLoading}
                error={error ?? undefined}
                onLoadMore={loadMore}
                hasMore={hasMore}
                scrollToBottomRef={scrollToBottomRef}
            />

            {/* Input form */}
            <MessageForm
                meetupId={meetupId}
                chatService={chatService}
                onMessageSent={handleMessageSent}
            />
        </div>
    );
}

function chatMessageKey(message: ChatMessage): string {
    return message.id?.toString() ?? message.uri?.split("/").pop() ?? "";
}

function numericId(message: ChatMessage): number {
    const id = message.id ?? Number.parseInt(message.uri?.split("/").pop() ?? "0", 10);
    return Number.isFinite(id) ? id : 0;
}