import type { Resource } from "halfred";
import { deleteHal, getEmbedded, getHal, getNextPage, getPage, mergeHal, patchHal, postHal, withQuery } from "./halClient";
import type { AuthProvider } from "@/lib/authProvider";
import type { HalPage } from "@/types/hal";
import type { Membership, MembershipEntity, GroupRole, MembershipStatus } from "@/types/membership";

/**
 * HAL service for memberships.
 *
 * Endpoints:
 * - GET /memberships
 * - POST /memberships
 * - GET /memberships/{id}
 * - PATCH /memberships/{id}
 * - DELETE /memberships/{id}
 * - GET /memberships/search/findByGroupId?group=...
 * - GET /memberships/search/findByMember?member=...
 * - GET /memberships/search/findByGroupAndMember?group=...&member=...
 */
export class MembershipService {
    constructor(private authProvider: AuthProvider) {
    }

    async getMemberships(): Promise<Membership[]> {
        return this.readMemberships(await getHal("/memberships", this.authProvider));
    }

    /** Paged listing: Spring Data REST exposes `page` metadata and HAL `next`/`prev` links. */
    async getMembershipsPage(page = 0, size = 20): Promise<HalPage<MembershipEntity>> {
        return getPage<MembershipEntity>("/memberships", "memberships", this.authProvider, { page, size });
    }

    /** Follows HAL `next` links to build a full list. Each page is processed through `readMemberships`
     * so that `member` HAL links are resolved to actual usernames and membership ids are extracted
     * from self links. */
    async getAllMemberships(maxPages = 20): Promise<Membership[]> {
        let resource = await getHal("/memberships?page=0&size=100", this.authProvider);
        let all = await this.readMemberships(resource);
        while (maxPages > 1) {
            const nextHref = resource.link("next")?.href;
            if (!nextHref) break;
            resource = await getHal(nextHref, this.authProvider);
            all.push(...(await this.readMemberships(resource)));
            maxPages--;
        }
        return all;
    }

    async getMembershipById(id: string | number): Promise<Membership> {
        return mergeHal<MembershipEntity>(await getHal(`/memberships/${id}`, this.authProvider));
    }

    async createMembership(membership: MembershipEntity): Promise<Membership> {
        return mergeHal<MembershipEntity>(await postHal("/memberships", membership, this.authProvider));
    }

    async updateMembership(id: string | number, changes: Partial<MembershipEntity>): Promise<Membership> {
        const resource = await patchHal(`/memberships/${id}`, changes, this.authProvider);
        // Spring Data REST answers 204 to PATCH, so read the resource back when there is no body.
        return resource ? mergeHal<MembershipEntity>(resource) : this.getMembershipById(id);
    }

    async deleteMembership(id: string | number): Promise<void> {
        await deleteHal(`/memberships/${id}`, this.authProvider);
    }

    /** `GET /memberships/search/findByGroupId?group=...` */
    async findByGroupId(group: string | number): Promise<Membership[]> {
        // Spring Data REST expects the group as a HAL URI (e.g. /groups/42), not a bare id.
        const groupUri = String(group).startsWith("/groups/") ? String(group) : `/groups/${group}`;
        const path = withQuery("/memberships/search/findByGroupId", { group: groupUri });
        return this.readMemberships(await getHal(path, this.authProvider));
    }

    /** `GET /memberships/search/findByMember?member=...` */
    async findByMember(member: string): Promise<Membership[]> {
        const path = withQuery("/memberships/search/findByMember", { member });
        return this.readMemberships(await getHal(path, this.authProvider));
    }

    /** `GET /memberships/search/findByGroupAndMember?group=...&member=...` */
    async findByGroupAndMember(group: string | number, member: string): Promise<Membership[]> {
        const path = withQuery("/memberships/search/findByGroupAndMember", { group, member });
        return this.readMemberships(await getHal(path, this.authProvider));
    }

    /** Get active memberships for a group (filters by ACTIVE status). */
    async getActiveMembershipsByGroup(group: string | number): Promise<Membership[]> {
        const all = await this.findByGroupId(group);
        return all.filter(m => m.status === "ACTIVE");
    }

    /** Get pending memberships for a group (filters by PENDING status). */
    async getPendingMembershipsByGroup(group: string | number): Promise<Membership[]> {
        const all = await this.findByGroupId(group);
        return all.filter(m => m.status === "PENDING");
    }

    /** Check if a user is a member of a group with a specific role or higher. */
    async hasRoleInGroup(member: string, group: string | number, requiredRole: GroupRole): Promise<boolean> {
        const memberships = await this.findByGroupId(group);
        const active = memberships.find(
            (m) => m.status === "ACTIVE" && (m.member ?? "").endsWith(`/${member}`),
        );
        if (!active || !active.role) return false;

        const roleHierarchy: Record<GroupRole, number> = {
            MEMBER: 1,
            ADMIN: 2,
            OWNER: 3,
        };

        return (roleHierarchy[active.role] ?? 0) >= (roleHierarchy[requiredRole] ?? 0);
    }

    /** All membership searches return `List<Membership>`, embedded under the `memberships` relation. */
    private async readMemberships(resource: Resource): Promise<Membership[]> {
        const embedded = getEmbedded<MembershipEntity>(resource, "memberships");
        const result: Membership[] = [];
        for (const m of embedded) {
            const original = m.original() as MembershipEntity;
            let member = original.member;
            // `member` may be a HAL link path like `/memberships/{id}/member` or an absolute URL
            // rather than a bare username. Follow it to get the actual user's username.
            const memberLink = m.link("member")?.href ?? member;
            if (memberLink && (memberLink.startsWith("http") || memberLink.startsWith("/memberships/") || memberLink.startsWith("/users/"))) {
                try {
                    const userResource = await getHal(memberLink, this.authProvider);
                    member = (userResource.original() as { username?: string }).username ?? member;
                } catch {
                    // Keep the raw member value when the user is not visible.
                }
            }
            // Embedded Spring Data REST resources don't include `id` directly; extract it
            // from the HAL self link so that update/delete operations work.
            const membershipId = MembershipService.extractMembershipId(m);
            if (membershipId !== undefined && membershipId !== null) {
                original.id = membershipId as number;
            }
            result.push({ ...original, member } as Membership);
        }
        return result;
    }

    /** Extracts the membership id from its HAL self link when `id` is absent from embedded resources. */
    static extractMembershipId(m: Resource & { original(): any }): string | number | undefined {
        const original = m.original();
        if (original.id) return original.id;
        const selfHref = m.link("self")?.href;
        if (selfHref) return selfHref.split("/").pop();
        if (original.uri) return String(original.uri).split("/").pop();
        return undefined;
    }
}
