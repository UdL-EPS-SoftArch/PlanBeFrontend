import { Resource } from "halfred";
import type { Audited } from "@/types/hal";

export type MembershipStatus = "PENDING" | "ACTIVE" | (string & {});
export type GroupRole = "OWNER" | "ADMIN" | "MEMBER" | (string & {});

/** `GET /memberships` and `GET /memberships/search/findByGroupId`. */
export interface MembershipEntity extends Audited {
    id?: number;
    uri?: string;
    group?: string | number;
    /** Username of the member (HAL link in responses). */
    member?: string;
    status?: MembershipStatus;
    role?: GroupRole;
    /** Instant when the membership was created (joined). */
    joinedAt?: string;
}

export type Membership = MembershipEntity & Resource;

export function isActiveMembership(status: MembershipStatus | undefined): boolean {
    return status === "ACTIVE";
}

/** Group owners and active ADMIN/OWNER members may manage the group's meetups. */
export function managesGroup(membership: Pick<MembershipEntity, "role" | "status">): boolean {
    return isActiveMembership(membership.status) && (membership.role === "OWNER" || membership.role === "ADMIN");
}

/** Role hierarchy: OWNER > ADMIN > MEMBER */
export function getRoleHierarchy(role: GroupRole): number {
    switch (role) {
        case "OWNER":
            return 3;
        case "ADMIN":
            return 2;
        case "MEMBER":
            return 1;
        default:
            return 0;
    }
}

/** `membership.member` may be a bare username or a HAL URI like `/users/foo` or `http://host/users/foo` or `/memberships/{id}/member`. Returns just the username. */
export function memberUsername(member: string | undefined): string | undefined {
    if (!member) return undefined;
    const parts = member.split("/").filter(Boolean);
    // If already a bare username (no slashes), return as-is
    if (parts.length === 1 && !member.startsWith("/") && !member.startsWith("http")) {
        return member;
    }
    const last = parts.pop();
    // If the member link is /memberships/{id}/member, the last part is "member" - need to look at the user link instead
    if (last === "member" && parts.length > 0) {
        // This is a /memberships/{id}/member link, we need to resolve it
        // Return undefined to signal unresolved
        return undefined;
    }
    return last;
}

/** Checks whether a member reference (bare username, /users/{username}, or /memberships/{id}/member)
 * resolves to the given username. For /memberships/{id}/member links the username cannot be
 * derived from the path alone, so we fall back to checking if the URI contains the username as a
 * path segment under /users/. */
export function memberMatchesUsername(member: string | undefined, username: string): boolean {
    if (!member) return false;
    const resolved = memberUsername(member);
    if (resolved) return resolved === username;
    // Fallback: the member URI may be /users/{username} or contain it as a segment
    return member.split("/").includes(username) || member.endsWith(`/${username}`);
}
