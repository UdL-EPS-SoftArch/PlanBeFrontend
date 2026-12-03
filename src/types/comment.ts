import { Resource } from "halfred";

/**
 * Backend `Comment` entity (RF-7). `author` is read-only (set from the authenticated user) and,
 * like `meetup`, is exposed only as a HAL link, so the service resolves both.
 */
export interface CommentEntity {
    uri?: string;
    id?: number;
    text: string;
    /** `/meetups/{id}` URI when writing. */
    meetup?: string;
    /** ISO-8601 instant set by the backend. */
    created?: string;
}

export type Comment = CommentEntity & Resource;

export type CommentAuthor = {
    username: string;
    displayName?: string;
    avatarUrl?: string;
};

/** Plain view model rendered by `CommentSection` (no HAL resources cross into the UI). */
export type CommentView = {
    id: number;
    text: string;
    created?: string;
    author?: CommentAuthor;
};

/** Backend limit (`@Length(max = 500)` on `Comment.text`). */
export const COMMENT_MAX_LENGTH = 500;

/**
 * Mirrors `MeetupStatus.allowsComments` as seeded by the backend (DBInitialization): cancelled and
 * finished meetups are closed to new comments. Unknown statuses default to allowing them.
 */
const STATUSES_WITHOUT_COMMENTS = new Set(["CANCELLED", "FINISHED"]);

export function statusAllowsComments(status: string | undefined): boolean {
    return !status || !STATUSES_WITHOUT_COMMENTS.has(status);
}

/** Only the author or an ADMIN may delete a comment (the backend enforces the same rule). */
export function canDeleteComment(
    comment: Pick<CommentView, "author">,
    viewer: { username: string; isAdmin: boolean } | null | undefined,
): boolean {
    if (!viewer) return false;
    return viewer.isAdmin || comment.author?.username === viewer.username;
}
