"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BellOff, Check, CheckCheck } from "lucide-react";
import { toast } from "sonner";
import { NotificationService } from "@/api/notificationApi";
import { EmptyState } from "@/components/common/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { clientAuthProvider } from "@/lib/authProvider";
import { getErrorMessage } from "@/lib/errors";
import { cn } from "@/lib/utils";
import { NOTIFICATIONS_CHANGED_EVENT, notifyNotificationsChanged } from "@/components/notifications/NotificationBell";
import { createStompConnection } from "@/lib/stompClient";
import {
    formatNotificationDate,
    notificationHref,
    notificationTypeLabel,
    type NotificationView,
} from "@/types/notification";

const POLL_INTERVAL_MS = 20_000;
const REFRESH_DEBOUNCE_MS = 250;

function unreadLabel(count: number): string {
    if (count === 0) return "Lo tienes todo al día";
    return count === 1 ? "1 sin leer" : `${count} sin leer`;
}

/**
 * Inbox list: unread notifications are highlighted and can be marked as read one by one or all at once.
 * Each notification links to `/me/notifications/{id}`, which resolves its `targetUri`.
 * Server rendering stays the source of truth; polling/STOMP only request a refresh.
 */
export function NotificationList({
    initialItems,
    initialUnread,
}: {
    initialItems: NotificationView[];
    initialUnread: number;
}) {
    const service = useMemo(() => new NotificationService(clientAuthProvider()), []);
    const router = useRouter();
    const [items, setItems] = useState(initialItems);
    const [unread, setUnread] = useState(initialUnread);
    const [pending, setPending] = useState<number | "all" | null>(null);
    const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
    const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    // Coalesce refreshes coming from the bell, the poll and several STOMP messages at once.
    const scheduleRefresh = useCallback(() => {
        if (refreshTimerRef.current) return;
        refreshTimerRef.current = setTimeout(() => {
            refreshTimerRef.current = null;
            router.refresh();
        }, REFRESH_DEBOUNCE_MS);
    }, [router]);

    useEffect(() => {
        const startPolling = () => {
            if (pollTimerRef.current) return;
            pollTimerRef.current = setInterval(scheduleRefresh, POLL_INTERVAL_MS);
        };
        const stopPolling = () => {
            if (pollTimerRef.current) {
                clearInterval(pollTimerRef.current);
                pollTimerRef.current = null;
            }
        };
        const onVisibility = () => {
            if (document.visibilityState === "visible") {
                scheduleRefresh();
                startPolling();
            } else {
                stopPolling();
            }
        };

        window.addEventListener("focus", scheduleRefresh);
        window.addEventListener(NOTIFICATIONS_CHANGED_EVENT, scheduleRefresh);
        document.addEventListener("visibilitychange", onVisibility);
        if (document.visibilityState === "visible") startPolling();

        return () => {
            stopPolling();
            if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
            window.removeEventListener("focus", scheduleRefresh);
            window.removeEventListener(NOTIFICATIONS_CHANGED_EVENT, scheduleRefresh);
            document.removeEventListener("visibilitychange", onVisibility);
        };
    }, [scheduleRefresh]);

    useEffect(() => {
        let cancelled = false;
        let connection: Awaited<ReturnType<typeof createStompConnection>> | undefined;
        let unsubscribeQueue: (() => void) | undefined;

        void createStompConnection(clientAuthProvider())
            .then(created => {
                if (cancelled) {
                    void created.disconnect();
                    return;
                }
                connection = created;
                unsubscribeQueue = created.subscribe("/user/queue/notifications", () => {
                    notifyNotificationsChanged();
                    scheduleRefresh();
                });
            })
            .catch(() => {
                // Polling remains active as the fallback.
            });

        return () => {
            cancelled = true;
            unsubscribeQueue?.();
            void connection?.disconnect();
        };
    }, [scheduleRefresh]);

    const markAsRead = async (notification: NotificationView) => {
        setPending(notification.id);
        try {
            await service.markAsRead(notification.id);
            setItems(current => current.map(item => item.id === notification.id ? { ...item, read: true } : item));
            setUnread(current => Math.max(0, current - 1));
            notifyNotificationsChanged();
        } catch (error) {
            toast.error(getErrorMessage(error));
        } finally {
            setPending(null);
        }
    };

    const markAllAsRead = async () => {
        setPending("all");
        try {
            await service.markAllAsRead();
            setItems(current => current.map(item => ({ ...item, read: true })));
            setUnread(0);
            notifyNotificationsChanged();
            toast.success("Todas las notificaciones están marcadas como leídas.");
            router.refresh();
        } catch (error) {
            toast.error(getErrorMessage(error));
        } finally {
            setPending(null);
        }
    };

    if (items.length === 0) {
        return (
            <EmptyState
                icon={<BellOff />}
                title="No tienes notificaciones"
                description="Aquí verás las invitaciones, los cambios en tus quedadas y las plazas que se liberen."
                action={<Button asChild variant="outline"><Link href="/meetups">Explorar quedadas</Link></Button>}
            />
        );
    }

    return (
        <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <p role="status" data-testid="unread-summary" className="text-sm text-ink-soft">{unreadLabel(unread)}</p>
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    data-testid="mark-all-read"
                    disabled={unread === 0 || pending !== null}
                    onClick={markAllAsRead}
                >
                    <CheckCheck aria-hidden="true" />
                    Marcar todas como leídas
                </Button>
            </div>

            <ul className="flex flex-col gap-2" aria-label="Notificaciones">
                {items.map(notification => {
                    const date = formatNotificationDate(notification.created);
                    return (
                        <li
                            key={notification.id}
                            data-testid="notification-item"
                            data-read={notification.read ? "true" : "false"}
                            className={cn(
                                "flex flex-wrap items-start gap-3 rounded-lg border p-4 sm:flex-nowrap",
                                notification.read ? "bg-background" : "border-primary/40 bg-accent",
                            )}
                        >
                            <span
                                aria-hidden="true"
                                className={cn("mt-2 size-2.5 shrink-0 rounded-full", notification.read ? "bg-transparent" : "bg-primary")}
                            />
                            <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-xs font-semibold uppercase tracking-wide text-primary">
                                        {notificationTypeLabel(notification.type)}
                                    </span>
                                    {notification.read
                                        ? <Badge variant="muted" data-testid="notification-status">Leída</Badge>
                                        : <Badge data-testid="notification-status">Nueva</Badge>}
                                </div>
                                <Link
                                    href={notificationHref(notification)}
                                    data-testid="notification-link"
                                    className={cn("mt-1 block break-words underline-offset-4 hover:underline", !notification.read && "font-semibold")}
                                >
                                    {notification.message}
                                </Link>
                                {date && <time dateTime={notification.created} className="mt-1 block text-xs text-ink-soft">{date}</time>}
                            </div>
                            {!notification.read && (
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    data-testid="mark-read"
                                    disabled={pending !== null}
                                    onClick={() => markAsRead(notification)}
                                >
                                    <Check aria-hidden="true" />
                                    Marcar como leída
                                </Button>
                            )}
                        </li>
                    );
                })}
            </ul>
        </div>
    );
}
