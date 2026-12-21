"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, Check } from "lucide-react";
import { toast } from "sonner";
import { NotificationService } from "@/api/notificationApi";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { clientAuthProvider } from "@/lib/authProvider";
import { getErrorMessage } from "@/lib/errors";
import { createStompConnection, type StompConnectionStatus } from "@/lib/stompClient";
import {
    formatNotificationDate,
    notificationHref,
    notificationTypeLabel,
    type NotificationView,
} from "@/types/notification";

/** Number of unread notifications previewed in the popover. */
const PREVIEW_SIZE = 5;

/** Background refresh while the tab is visible; STOMP pushes arrive in between. */
const POLL_INTERVAL_MS = 20_000;

/** Fired by the inbox when it marks notifications as read, so the bell can refresh its counter. */
export const NOTIFICATIONS_CHANGED_EVENT = "planbe:notifications-changed";

export function notifyNotificationsChanged(): void {
    if (typeof window !== "undefined") window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED_EVENT));
}

function countLabel(total: number): string {
    return total > 99 ? "99+" : String(total);
}

/**
 * Navbar bell for signed-in users: badge with the unread count and a popover with the latest unread
 * notifications. It reloads on navigation, focus, a 20 s visible-tab poll, STOMP pushes and inbox changes.
 */
export function NotificationBell() {
    const service = useMemo(() => new NotificationService(clientAuthProvider()), []);
    const pathname = usePathname();
    const [items, setItems] = useState<NotificationView[]>([]);
    const [total, setTotal] = useState(0);
    const [loaded, setLoaded] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [open, setOpen] = useState(false);
    const [stompStatus, setStompStatus] = useState<StompConnectionStatus>("disconnected");
    const loadingRef = useRef(false);
    const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

    const load = useCallback(async () => {
        if (loadingRef.current) return;
        loadingRef.current = true;
        try {
            const unread = await service.getUnread(PREVIEW_SIZE);
            setItems(unread.items);
            setTotal(unread.total);
            setError(null);
        } catch (err) {
            setError(getErrorMessage(err));
        } finally {
            loadingRef.current = false;
            setLoaded(true);
        }
    }, [service]);

    useEffect(() => {
        // Initial load and reload after each navigation (opening a notification marks it as read).
        // eslint-disable-next-line react-hooks/set-state-in-effect
        void load();
    }, [load, pathname]);

    useEffect(() => {
        const reload = () => { void load(); };
        const startPolling = () => {
            if (pollTimerRef.current) return;
            pollTimerRef.current = setInterval(reload, POLL_INTERVAL_MS);
        };
        const stopPolling = () => {
            if (pollTimerRef.current) {
                clearInterval(pollTimerRef.current);
                pollTimerRef.current = null;
            }
        };
        const onVisibility = () => {
            if (document.visibilityState === "visible") {
                reload();
                startPolling();
            } else {
                stopPolling();
            }
        };

        window.addEventListener("focus", reload);
        window.addEventListener(NOTIFICATIONS_CHANGED_EVENT, reload);
        document.addEventListener("visibilitychange", onVisibility);
        if (document.visibilityState === "visible") startPolling();

        return () => {
            stopPolling();
            window.removeEventListener("focus", reload);
            window.removeEventListener(NOTIFICATIONS_CHANGED_EVENT, reload);
            document.removeEventListener("visibilitychange", onVisibility);
        };
    }, [load]);

    // STOMP pushes only request a REST reload; polling remains the fallback if the broker fails.
    useEffect(() => {
        let cancelled = false;
        let connection: Awaited<ReturnType<typeof createStompConnection>> | undefined;
        let unsubscribeStatus: (() => void) | undefined;
        let unsubscribeQueue: (() => void) | undefined;

        void createStompConnection(clientAuthProvider())
            .then(created => {
                if (cancelled) {
                    void created.disconnect();
                    return;
                }
                connection = created;
                unsubscribeStatus = created.onStatusChange(setStompStatus);
                unsubscribeQueue = created.subscribe("/user/queue/notifications", () => {
                    void load();
                });
            })
            .catch(() => {
                if (!cancelled) setStompStatus("disconnected");
            });

        return () => {
            cancelled = true;
            unsubscribeQueue?.();
            unsubscribeStatus?.();
            void connection?.disconnect();
        };
    }, [load]);

    const markAsRead = async (notification: NotificationView) => {
        try {
            await service.markAsRead(notification.id);
            setItems(current => current.filter(item => item.id !== notification.id));
            setTotal(current => Math.max(0, current - 1));
            // Refill the preview with the next unread notification, if any.
            void load();
        } catch (err) {
            toast.error(getErrorMessage(err));
        }
    };

    const label = total > 0 ? `Notificaciones: ${total} sin leer` : "Notificaciones";

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
                <Button
                    type="button"
                    variant="ghost"
                    size="icon-lg"
                    aria-label={label}
                    data-testid="notification-bell"
                    className="relative rounded-full"
                >
                    <Bell className="size-5" aria-hidden="true" />
                    {total > 0 && (
                        <span
                            data-testid="notification-count"
                            aria-hidden="true"
                            className="absolute -right-0.5 -top-0.5 inline-flex min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[11px] font-semibold leading-5 text-primary-foreground tabular-nums"
                        >
                            {countLabel(total)}
                        </span>
                    )}
                </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-80 p-0" data-testid="notification-popover">
                <div className="flex items-center justify-between border-b px-4 py-3">
                    <p className="font-semibold">Notificaciones</p>
                    <div className="flex items-center gap-2">
                        {stompStatus === "connected" && <span className="text-[11px] text-ink-soft">En vivo</span>}
                        {total > 0 && <span className="text-xs text-ink-soft">{total} sin leer</span>}
                    </div>
                </div>

                {!loaded ? (
                    <div role="status" className="flex flex-col gap-2 p-4">
                        <span className="sr-only">Cargando notificaciones…</span>
                        <Skeleton className="h-12" />
                        <Skeleton className="h-12" />
                    </div>
                ) : error ? (
                    <p role="alert" className="px-4 py-6 text-center text-sm text-destructive">{error}</p>
                ) : items.length === 0 ? (
                    <p data-testid="notification-bell-empty" className="px-4 py-6 text-center text-sm text-ink-soft">
                        No tienes notificaciones sin leer.
                    </p>
                ) : (
                    <ul className="max-h-80 divide-y overflow-y-auto">
                        {items.map(notification => {
                            const date = formatNotificationDate(notification.created);
                            return (
                                <li key={notification.id} data-testid="notification-bell-item" className="flex items-start gap-2 px-4 py-3">
                                    <Link
                                        href={notificationHref(notification)}
                                        onClick={() => setOpen(false)}
                                        className="min-w-0 flex-1 rounded-sm text-sm outline-offset-2 hover:underline"
                                    >
                                        <span className="block text-xs font-semibold uppercase tracking-wide text-primary">
                                            {notificationTypeLabel(notification.type)}
                                        </span>
                                        <span data-testid="notification-message" className="block break-words">{notification.message}</span>
                                        {date && <time dateTime={notification.created} className="block text-xs text-ink-soft">{date}</time>}
                                    </Link>
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        className="size-8 shrink-0"
                                        aria-label="Marcar como leída"
                                        title="Marcar como leída"
                                        data-testid="notification-mark-read"
                                        onClick={() => markAsRead(notification)}
                                    >
                                        <Check className="size-4" aria-hidden="true" />
                                    </Button>
                                </li>
                            );
                        })}
                    </ul>
                )}

                <div className="border-t p-2">
                    <Button asChild variant="ghost" className="w-full">
                        <Link href="/me/notifications" onClick={() => setOpen(false)} data-testid="notification-see-all">
                            Ver todas
                        </Link>
                    </Button>
                </div>
            </PopoverContent>
        </Popover>
    );
}
