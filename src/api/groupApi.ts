import type { Resource } from "halfred";
import { deleteHal, getEmbedded, getHal, getNextPage, getPage, mergeHal, patchHal, postHal, withQuery } from "./halClient";
import type { AuthProvider } from "@/lib/authProvider";
import type { HalPage } from "@/types/hal";
import type { Group, GroupEntity } from "@/types/group";

/**
 * HAL service for groups.
 *
 * Endpoints:
 * - GET /groups
 * - POST /groups
 * - GET /groups/{id}
 * - PATCH /groups/{id}
 * - DELETE /groups/{id}
 * - GET /groups/search/findByOwnedBy?user=...
 * - GET /groups/search/findByName?name=...
 */
export class GroupService {
    constructor(private authProvider: AuthProvider) {
    }

    async getGroups(): Promise<Group[]> {
        return this.readGroups(await getHal("/groups", this.authProvider));
    }

    /** Paged listing: Spring Data REST exposes `page` metadata and HAL `next`/`prev` links. */
    async getGroupsPage(page = 0, size = 20): Promise<HalPage<GroupEntity>> {
        return getPage<GroupEntity>("/groups", "groups", this.authProvider, { page, size });
    }

    /** Follows HAL `next` links to build a full list. */
    async getAllGroups(maxPages = 20): Promise<Group[]> {
        let current = await this.getGroupsPage(0, 100);
        const all = [...current.items];
        while (current.links.next && maxPages > 1) {
            const next = await getNextPage<GroupEntity>(current, this.authProvider);
            if (!next) break;
            current = next;
            all.push(...next.items);
            maxPages--;
        }
        return all;
    }

    async getGroupById(id: string | number): Promise<Group> {
        return mergeHal<GroupEntity>(await getHal(`/groups/${id}`, this.authProvider));
    }

    async createGroup(group: GroupEntity): Promise<Group> {
        return mergeHal<GroupEntity>(await postHal("/groups", group, this.authProvider));
    }

    async updateGroup(id: string | number, changes: Partial<GroupEntity>): Promise<Group> {
        const resource = await patchHal(`/groups/${id}`, changes, this.authProvider);
        // Spring Data REST answers 204 to PATCH, so read the resource back when there is no body.
        return resource ? mergeHal<GroupEntity>(resource) : this.getGroupById(id);
    }

    async deleteGroup(id: string | number): Promise<void> {
        await deleteHal(`/groups/${id}`, this.authProvider);
    }

    /** `GET /groups/search/findByOwnedBy?user=...` */
    async findByOwnedBy(user: string): Promise<Group[]> {
        const path = withQuery("/groups/search/findByOwnedBy", { user });
        return this.readGroups(await getHal(path, this.authProvider));
    }

    /** `GET /groups/search/findByName?name=...` */
    async findByName(name: string): Promise<Group[]> {
        const path = withQuery("/groups/search/findByName", { name });
        return this.readGroups(await getHal(path, this.authProvider));
    }

    /** All group searches return `List<Group>`, embedded under the `groups` relation. */
    private readGroups(resource: Resource): Group[] {
        return getEmbedded<GroupEntity>(resource, "groups");
    }
}