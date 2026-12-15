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
    const [hasMore, setHasMore] = useState(true);
    const [page, setPage] = useState(0);
    const [isConnected, setIsConnected] = useState(true); // For WebSocket fallback indicator

    const pollIntervalRef = useRef<NodeJS.Timeout | null>(null);
    const scrollToBottomRef = useRef<HTMLDivElement>(null);
    const lastMessageIdRef = useRef<number | null>(null);
    const isMountedRef = useRef(true);

    // Scroll to bottom when new messages arrive
    const scrollToBottom = useCallback(() => {
        scrollToBottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }, []);

    // Load initial messages
    const loadMessages = useCallback(async (pageNum = 0, append = false) => {
        if (!isMountedRef.current) return;

        try {
            setError(null);
            if (!append) setIsLoading(true);

            const result: ChatMessagePage = await chatService.getMessagesPage(meetupId, pageNum, 50);
            const newMessages = result.items;

            if (!isMountedRef.current) return;

            if (append) {
                setMessages(prev => {
                    // Merge and deduplicate by id
                    const combined = [...newMessages, ...prev];
                    const seen = new Set<string>();
                    return combined.filter(msg => {
                        const key = chatMessageKey(msg);
                        if (seen.has(key)) return false;
                        seen.add(key);
                        return true;
                    }).slice(0, MAX_MESSAGES);
                });
            } else {
                setMessages(newMessages.slice(0, MAX_MESSAGES));
            }

            // Track last message id for incremental polling
            if (newMessages.length > 0) {
                const latest = newMessages.reduce((max, msg) => {
                    const id = msg.id ?? Number.parseInt(chatMessageKey(msg) || "0", 10);
                    return id > max ? id : max;
                }, 0);
                lastMessageIdRef.current = latest || null;
            }

            setHasMore(!!result.links.next);
            setPage(pageNum);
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
    }, [chatService, meetupId]);

    // Poll for new messages
    const pollForMessages = useCallback(async () => {
        if (!isMountedRef.current || isPolling) return;

        setIsPolling(true);
        try {
            if (lastMessageIdRef.current !== null) {
                // Try incremental fetch first
                const newMessages = await chatService.getMessagesAfter(meetupId, lastMessageIdRef.current, 50);
                if (!isMountedRef.current) return;

                if (newMessages.length > 0) {
                    setMessages(prev => {
                        const combined = [...prev, ...newMessages];
                        const seen = new Set<string>();
                        return combined.filter(msg => {
                            const key = chatMessageKey(msg);
                            if (seen.has(key)) return false;
                            seen.add(key);
                            return true;
                        }).slice(-MAX_MESSAGES);
                    });

                    const latest = newMessages.reduce((max, msg) => {
                        const id = msg.id ?? Number.parseInt(chatMessageKey(msg) || "0", 10);
                        return id > max ? id : max;
                    }, lastMessageIdRef.current);
                    lastMessageIdRef.current = latest;
                    setIsConnected(true);
                }
            } else {
                // Fallback to full reload if no last ID
                await loadMessages(0, false);
            }
        } catch (err) {
            if (!isMountedRef.current) return;
            setIsConnected(false);
            console.warn("Chat polling failed:", err);
        } finally {
            if (isMountedRef.current) {
                setIsPolling(false);
            }
        }
    }, [chatService, meetupId, isPolling, loadMessages]);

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
        loadMessages(page + 1, true);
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
            await loadMessages(0, false);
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
                disabled={!isConnected}
            />
        </div>
    );
}

function chatMessageKey(message: ChatMessage): string {
    return message.id?.toString() ?? message.uri?.split("/").pop() ?? "";
}