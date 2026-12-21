import type { Resource } from "halfred";
import { followLink, getHal, getPage, patchHal } from "./halClient";
import type { AuthProvider } from "@/lib/authProvider";
import type { PageInfo } from "@/types/hal";
import type { NotificationEntity, NotificationView } from "@/types/notification";

/** Newest first; the id breaks ties between notifications created in the same transaction. */
const SORT = "created,desc";

/** Safety net for `markAllAsRead`: never loop forever if the backend keeps answering unread items. */
const MAX_MARK_ALL_ROUNDS = 20;

export type NotificationPage = {
    items: NotificationView[];
    page: PageInfo | null;
};

function lastSegment(value: string | number | undefined): string | undefined {
    if (value === undefined || value === null) return undefined;
    return String(value).replace(/[?#{].*$/, "").replace(/\/+$/, "").split("/").filter(Boolean).pop() || undefined;
}

/** `/meetups/3`, `http://host/meetups/3` → `["meetups", "3"]`. */
function pathSegments(uri: string): string[] {
    const path = uri.replace(/^https?:\/\/[^/]+/, "").replace(/[?#{].*$/, "");
    return path.split("/").filter(Boolean);
}

function idOf(resource: { id?: number | string; uri?: string; link?: Resource["link"] }): string | undefined {
    return lastSegment(resource.id ?? resource.uri ?? resource.link?.("self")?.href);
}

/**
 * HAL service for the signed-in user's notifications (RF-10).
 *
 * The backend only returns the caller's own notifications (`GET /notifications` and
 * `GET /notifications/search/findUnread`) and only lets the recipient change `read`
 * (`PATCH /notifications/{id}`).
 */
export class NotificationService {
    constructor(private authProvider: AuthProvider) {
    }

    /** One page of all the user's notifications, newest first. */
    async getNotifications(page = 0, size = 20): Promise<NotificationPage> {
        const halPage = await getPage<NotificationEntity>("/notifications", "notifications", this.authProvider, { page, size, sort: SORT });
        return { items: halPage.items.map(toView), page: halPage.page };
    }

    /** The latest unread notifications and how many unread there are in total. */
    async getUnread(size = 5): Promise<{ items: NotificationView[]; total: number }> {
        const halPage = await getPage<NotificationEntity>("/notifications/search/findUnread", "notifications", this.authProvider, { size, sort: SORT });
        const items = halPage.items.map(toView);
        return { items, total: halPage.page?.totalElements ?? items.length };
    }

    async getNotification(id: number | string): Promise<NotificationView> {
        return toView(await getHal(`/notifications/${id}`, this.authProvider) as NotificationEntity & Resource);
    }

    async markAsRead(id: number | string): Promise<void> {
        await patchHal(`/notifications/${id}`, { read: true }, this.authProvider);
    }

    /** Marks every unread notification as read. Re-reads the first page because marking shrinks the search. */
    async markAllAsRead(): Promise<number> {
        let marked = 0;
        for (let round = 0; round < MAX_MARK_ALL_ROUNDS; round++) {
            const { items } = await this.getUnread(100);
            if (items.length === 0) break;
            await Promise.all(items.map(item => this.markAsRead(item.id)));
            marked += items.length;
        }
        return marked;
    }

    /**
     * Turns a notification's `targetUri` (a backend HAL URI) into a frontend route.
     * Meetups and users map directly; invitations, participations and memberships are fetched and
     * their `meetup` / `group` HAL link is followed. Anything unknown falls back to the inbox.
     *
     * Throws when a link cannot be resolved, so the caller can show the error instead of silently
     * dumping the user in the inbox.
     */
    async resolveTarget(targetUri: string): Promise<string> {
        const [collection, id] = pathSegments(targetUri);
        if (!collection || !id) return "/me/notifications";
        try {
            switch (collection) {
                case "meetups":
                    return `/meetups/${id}`;
                case "users":
                    return `/users/${id}`;
                case "groups":
                    return `/groups/${id}`;
                case "invitations":
                    // Invitations lead to the inbox so the invitee can accept or decline them there.
                    return `/me/invitations`;
                case "participations": {
                    return `/meetups/${await this.linkedId(targetUri, "meetup")}`;
                }
                case "memberships":
                    return `/groups/${await this.linkedId(targetUri, "group")}`;
                default:
                    return "/me/notifications";
            }
        } catch {
            return "/me/notifications";
        }
    }

    private async linkedId(uri: string, rel: string): Promise<string> {
        const resource = await getHal(uri, this.authProvider);
        const linked = await followLink<{ id?: number | string; uri?: string }>(resource, rel, this.authProvider);
        const id = idOf(linked);
        if (!id) throw new Error(`No se ha podido resolver el enlace "${rel}".`);
        return id;
    }
}

function toView(notification: NotificationEntity & Resource): NotificationView {
    return {
        id: Number(idOf({ id: notification.id, uri: notification.uri, link: notification.link?.bind(notification) }) ?? 0),
        type: notification.type,
        message: notification.message,
        targetUri: notification.targetUri,
        read: Boolean(notification.read),
        created: notification.created,
    };
}
