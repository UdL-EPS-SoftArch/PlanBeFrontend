import { Resource } from "halfred";

/**
 * Notification types seeded by the backend (`NotificationType` catalog, RF-10). The catalog can grow
 * at runtime, so unknown values are still accepted as plain strings.
 */
export const NOTIFICATION_TYPES = ["INVITATION", "MEETUP_CANCELLED", "MEETUP_UPDATED", "SPOT_FREED", "GROUP_REQUEST"] as const;

export type KnownNotificationType = typeof NOTIFICATION_TYPES[number];
export type NotificationType = KnownNotificationType | (string & {});

/**
 * Backend `Notification` entity. Notifications are created by the backend handlers only;
 * the recipient may just flip `read` (`PATCH /notifications/{id}`).
 */
export interface NotificationEntity {
    uri?: string;
    id?: number;
    type: NotificationType;
    message: string;
    /**
     * Backend URI of the entity the notification is about (`/meetups/3`, `/invitations/5`,
     * `/memberships/7`). It is a HAL resource URI, not a frontend route: resolve it with
     * `NotificationService.resolveTarget`, which follows its HAL links (`followLink`).
     */
    targetUri: string;
    read: boolean;
    /** ISO-8601 instant set by the backend. */
    created?: string;
}

export type Notification = NotificationEntity & Resource;

/** Plain view model rendered by the bell and the inbox (no HAL resources cross into the UI). */
export type NotificationView = {
    id: number;
    type: NotificationType;
    message: string;
    targetUri: string;
    read: boolean;
    created?: string;
};

const TYPE_LABELS: Record<KnownNotificationType, string> = {
    INVITATION: "Invitación",
    MEETUP_CANCELLED: "Quedada cancelada",
    MEETUP_UPDATED: "Quedada modificada",
    SPOT_FREED: "Plaza liberada",
    GROUP_REQUEST: "Solicitud de grupo",
};

export function notificationTypeLabel(type: NotificationType): string {
    return TYPE_LABELS[type as KnownNotificationType] ?? "Aviso";
}

/**
 * Link behind a notification: `/me/notifications/{id}` marks it as read and redirects to its resolved
 * `targetUri`, so lists never have to resolve every target up front.
 */
export function notificationHref(notification: Pick<NotificationView, "id">): string {
    return `/me/notifications/${notification.id}`;
}

export function formatNotificationDate(iso: string | undefined): string | undefined {
    if (!iso) return undefined;
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return undefined;
    return date.toLocaleString("es-ES", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Europe/Madrid",
    });
}
