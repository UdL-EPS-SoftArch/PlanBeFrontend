import type { Resource } from "halfred";
import { deleteHal, getHal, getNextPage, getPage, postHal } from "./halClient";
import type { AuthProvider } from "@/lib/authProvider";
import type { CommentAuthor, CommentEntity, CommentView } from "@/types/comment";
import type { MeetupEntity } from "@/types/meetup";
import type { UserEntity } from "@/types/user";

function lastSegment(value: string | number | undefined): string | undefined {
    if (value === undefined || value === null) return undefined;
    return String(value).replace(/[?#{].*$/, "").replace(/\/+$/, "").split("/").filter(Boolean).pop() || undefined;
}

function idOf(resource: Pick<CommentEntity, "id" | "uri">): number | undefined {
    const raw = resource.id ?? lastSegment(resource.uri);
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : undefined;
}

/**
 * HAL service for comments (RF-7).
 *
 * `GET /comments/search/findByMeetupId` is not exported by the backend, so the meetup's comments
 * are read from `GET /comments` (already filtered by meetup visibility on the backend) and
 * matched through each comment's `meetup` link. If the search is exported later, only
 * `getMeetupComments` needs to change.
 */
export class CommentService {
    constructor(private authProvider: AuthProvider) {
    }

    async getMeetupComments(meetupId: string | number, maxPages = 10): Promise<CommentView[]> {
        const target = String(meetupId);
        const comments = await this.getAllComments(maxPages);
        const views = await Promise.all(comments.map(async comment => {
            if (await this.meetupIdOf(comment) !== target) return null;
            return this.toView(comment, await this.authorOf(comment));
        }));
        return views
            .filter((view): view is CommentView => view !== null)
            .sort((a, b) => (a.created ?? "").localeCompare(b.created ?? ""));
    }

    /** `POST /comments`: the backend sets the author from the authenticated user. */
    async createComment(meetupId: string | number, text: string, author: CommentAuthor): Promise<CommentView> {
        const created = await postHal("/comments", { text, meetup: `/meetups/${meetupId}` }, this.authProvider);
        return this.toView(created as CommentEntity & Resource, author);
    }

    async deleteComment(id: number): Promise<void> {
        await deleteHal(`/comments/${id}`, this.authProvider);
    }

    private async getAllComments(maxPages: number): Promise<(CommentEntity & Resource)[]> {
        let page = await getPage<CommentEntity>("/comments", "comments", this.authProvider, { size: 100 });
        const all = [...page.items];
        while (page.links.next && --maxPages > 0) {
            const next = await getNextPage<CommentEntity>(page, this.authProvider);
            if (!next) break;
            page = next;
            all.push(...next.items);
        }
        return all;
    }

    private async meetupIdOf(comment: Resource): Promise<string | undefined> {
        const href = comment.link("meetup")?.href;
        if (!href) return undefined;
        try {
            const meetup = await getHal(href, this.authProvider) as MeetupEntity & Resource;
            return lastSegment(meetup.id ?? meetup.uri ?? meetup.link("self")?.href);
        } catch {
            return undefined;
        }
    }

    private async authorOf(comment: Resource): Promise<CommentAuthor | undefined> {
        const href = comment.link("author")?.href;
        if (!href) return undefined;
        try {
            const user = await getHal(href, this.authProvider) as UserEntity & Resource;
            const username = user.username ?? lastSegment(user.uri);
            return username ? { username, displayName: user.displayName, avatarUrl: user.avatarUrl } : undefined;
        } catch {
            return undefined;
        }
    }

    private toView(comment: CommentEntity & Resource, author: CommentAuthor | undefined): CommentView {
        return {
            id: idOf({ id: comment.id, uri: comment.uri ?? comment.link("self")?.href }) ?? 0,
            text: comment.text,
            created: comment.created,
            author,
        };
    }
}
