"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, MessageSquare } from "lucide-react";
import { MessageList } from "./MessageList";
import { MessageForm } from "./MessageForm";
import type { ChatMessageService } from "@/api/chatApi";
import type { ChatMessage } from "@/types/chatMessage";
import type { ChatMessagePage } from "@/types/chatMessage";
import { clientAuthProvider } from "@/lib/authProvider";
import { getErrorMessage } from "@/lib/errors";
import { createStompConnection, type StompConnectionStatus } from "@/lib/stompClient";

const POLL_INTERVAL_MS = 4_000;
const MAX_MESSAGES = 100;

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
    const [stompStatus, setStompStatus] = useState<StompConnectionStatus>("disconnected");

    const pollIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
    const pollInFlightRef = useRef(false);
    const scrollToBottomRef = useRef<HTMLDivElement>(null);
    const isMountedRef = useRef(true);
    const hasLoadedRef = useRef(false);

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

    // Initial load: the newest page of findByMeetupId, which is the existing documented endpoint.
    const loadInitial = useCallback(async () => {
        if (!isMountedRef.current) return;
        setIsLoading(true);
        setError(null);
        try {
            const result: ChatMessagePage = await chatService.getLatestMessagesPage(meetupId, 50);
            if (!isMountedRef.current) return;
            setMessages(mergeMessages([], result.items));
            setHasMore(!!result.links.prev);
            setPage(result.page?.number ?? 0);
            hasLoadedRef.current = true;
        } catch (err) {
            if (isMountedRef.current) setError(getErrorMessage(err));
        } finally {
            if (isMountedRef.current) setIsLoading(false);
        }
    }, [chatService, meetupId, mergeMessages]);

    /**
     * REST fallback: poll the same endpoint and merge by id. A failed poll only logs; it never
     * disables the composer or stops the polling, so a WebSocket outage cannot break the chat.
     */
    const pollForMessages = useCallback(async () => {
        if (!isMountedRef.current || pollInFlightRef.current) return;

        pollInFlightRef.current = true;
        setIsPolling(true);
        try {
            const result = await chatService.getLatestMessagesPage(meetupId, 50);
            if (!isMountedRef.current) return;
            if (result.items.length > 0) setMessages(prev => mergeMessages(prev, result.items));
        } catch (err) {
            // Keep the last good messages; the next interval retries. The composer stays usable.
            if (isMountedRef.current) console.warn("Chat polling failed:", err);
        } finally {
            pollInFlightRef.current = false;
            if (isMountedRef.current) setIsPolling(false);
        }
    }, [chatService, meetupId, mergeMessages]);

    const startPolling = useCallback(() => {
        if (pollIntervalRef.current || !canChat) return;
        pollIntervalRef.current = setInterval(() => void pollForMessages(), POLL_INTERVAL_MS);
    }, [canChat, pollForMessages]);

    const stopPolling = useCallback(() => {
        if (pollIntervalRef.current) {
            clearInterval(pollIntervalRef.current);
            pollIntervalRef.current = null;
        }
    }, []);

    const handleMessageSent = useCallback(() => {
        void pollForMessages();
    }, [pollForMessages]);

    // Load older messages (findByMeetupId is ASC, so older pages are before the current one).
    const loadMore = useCallback(() => {
        if (!hasMore || isLoading) return;
        void (async () => {
            setIsLoading(true);
            try {
                const result = await chatService.getMessagesPage(meetupId, page - 1, 50);
                if (!isMountedRef.current) return;
                setMessages(prev => mergeMessages(result.items, prev));
                setHasMore(!!result.links.prev);
                setPage(result.page?.number ?? page - 1);
                setError(null);
            } catch (err) {
                if (isMountedRef.current) setError(getErrorMessage(err));
            } finally {
                if (isMountedRef.current) setIsLoading(false);
            }
        })();
    }, [chatService, hasMore, isLoading, mergeMessages, meetupId, page]);

    // Polling only runs while the tab is visible; STOMP may refresh in between.
    useEffect(() => {
        isMountedRef.current = true;
        if (!canChat) {
            return () => {
                isMountedRef.current = false;
            };
        }

        // eslint-disable-next-line react-hooks/set-state-in-effect
        void loadInitial();

        const onVisibilityChange = () => {
            if (document.visibilityState === "visible") {
                if (hasLoadedRef.current) void pollForMessages();
                startPolling();
            } else {
                stopPolling();
            }
        };

        document.addEventListener("visibilitychange", onVisibilityChange);
        onVisibilityChange();

        return () => {
            isMountedRef.current = false;
            stopPolling();
            document.removeEventListener("visibilitychange", onVisibilityChange);
        };
    }, [canChat, loadInitial, pollForMessages, startPolling, stopPolling]);

    // STOMP is an acceleration layer: a push triggers the same REST reconciliation and dedupe.
    useEffect(() => {
        if (!canChat) return;

        let cancelled = false;
        let connection: Awaited<ReturnType<typeof createStompConnection>> | undefined;
        let unsubscribeStatus: (() => void) | undefined;
        let unsubscribeTopic: (() => void) | undefined;

        void createStompConnection(clientAuthProvider())
            .then(created => {
                if (cancelled) {
                    void created.disconnect();
                    return;
                }
                connection = created;
                unsubscribeStatus = created.onStatusChange(setStompStatus);
                unsubscribeTopic = created.subscribe(`/topic/meetups/${meetupId}/chat`, () => {
                    void pollForMessages();
                });
            })
            .catch(() => {
                if (!cancelled) setStompStatus("disconnected");
            });

        return () => {
            cancelled = true;
            unsubscribeTopic?.();
            unsubscribeStatus?.();
            void connection?.disconnect();
        };
    }, [canChat, meetupId, pollForMessages]);

    useEffect(() => {
        if (messages.length > 0) scrollToBottom();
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

    const live = stompStatus === "connected";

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
                        className={`flex h-2 w-2 rounded-full ${live ? "bg-success" : "bg-ink-soft"}`}
                        aria-label={live ? "Conectado en tiempo real" : "Actualizando con polling"}
                    />
                    <span className="text-xs text-ink-soft">{live ? "En vivo" : "Polling"}</span>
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

            {/* Input form: REST sending always stays enabled, even if STOMP is down. */}
            <MessageForm
                meetupId={meetupId}
                chatService={chatService}
                onMessageSent={handleMessageSent}
            />
        </div>
    );
}

function chatMessageKey(message: ChatMessage): string {
    return message.id?.toString() ?? message.uri?.split("/").filter(Boolean).pop() ?? "";
}

function numericId(message: ChatMessage): number {
    const id = message.id ?? Number.parseInt(message.uri?.split("/").filter(Boolean).pop() ?? "0", 10);
    return Number.isFinite(id) ? id : 0;
}
