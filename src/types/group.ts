import { Resource } from "halfred";
import type { Audited } from "@/types/hal";
import type { Visibility } from "@/types/meetup";

/** `GET /groups/{id}`. Associations (`ownedBy`) arrive as HAL links. */
export interface GroupEntity extends Audited {
    id?: number;
    uri?: string;
    name: string;
    description?: string;
    visibility?: Visibility;
    avatarUrl?: string;
    /** Username or `/users/{username}` URI; the HAL link is the reliable form. */
    ownedBy?: string;
}

export type Group = GroupEntity & Resource;

/** Extract the backend id from a group's `id` field or its HAL self URI. */
export function groupId(group: Pick<GroupEntity, "id" | "uri"> | null | undefined): string | number | undefined {
    if (!group) return undefined;
    if (group.id != null) return group.id;
    if (group.uri) {
        const parts = group.uri.split("/").filter(Boolean);
        return parts[parts.length - 1] || undefined;
    }
    return undefined;
}

/** Strip HAL metadata so a Group resource can be passed to Client Components. */
export function plainGroup(group: Group): GroupEntity {
    return {
        id: group.id,
        uri: group.uri,
        name: group.name,
        description: group.description,
        visibility: group.visibility,
        avatarUrl: group.avatarUrl,
        ownedBy: group.ownedBy,
    };
}
