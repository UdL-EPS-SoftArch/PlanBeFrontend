import Link from "next/link";
import { GroupService } from "@/api/groupApi";
import { MembershipService } from "@/api/membershipApi";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { PageContainer } from "@/components/common/PageContainer";
import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { serverAuthProvider } from "@/lib/serverAuthProvider";
import { requireUser } from "@/lib/session";
import { getErrorMessage } from "@/lib/errors";
import type { Group } from "@/types/group";
import { groupId } from "@/types/group";
import type { Membership } from "@/types/membership";
import { isActiveMembership, memberMatchesUsername } from "@/types/membership";

export const metadata = { title: "Mis grupos" };

export default async function MyGroupsPage() {
    const user = await requireUser("/me/groups");
    const auth = serverAuthProvider;

    let ownedGroups: Group[] = [];
    let memberGroups: Group[] = [];
    let error: string | null = null;

    try {
        const groupService = new GroupService(auth);
        const membershipService = new MembershipService(auth);

        // Groups owned by the user (this endpoint exists)
        ownedGroups = await groupService.findByOwnedBy(user.username);

        // Groups where the user is an active member.
        // The backend does NOT expose groups/search/findByMember, so we fetch all memberships,
        // filter by the viewer's username and ACTIVE status, then match against all groups.
        const allMemberships = await membershipService.getAllMemberships();
        const memberGroupIds = new Set(
            allMemberships
                .filter((m) => {
                    if (!isActiveMembership(m.status)) return false;
                    return memberMatchesUsername(m.member, user.username);
                })
                .map((m) => {
                    const g = m.group;
                    if (typeof g === "string") {
                        const parts = g.split("/").filter(Boolean);
                        return parts[parts.length - 1] || g;
                    }
                    return String(g);
                })
                .filter((g): g is string => typeof g === "string"),
        );

        if (memberGroupIds.size > 0) {
            const allGroups = await groupService.getAllGroups();
            memberGroups = allGroups.filter((g) => {
                const gid = groupId(g);
                return gid != null && memberGroupIds.has(String(gid));
            });
        }
    } catch (err) {
        error = getErrorMessage(err);
        ownedGroups = [];
        memberGroups = [];
    }

    // Combine and deduplicate (in case user owns and is also member of same group)
    const allGroups = [...ownedGroups];
    const ownedUris = new Set(ownedGroups.map((g) => g.uri));
    for (const g of memberGroups) {
        if (!ownedUris.has(g.uri)) allGroups.push(g);
    }

    return (
        <PageContainer>
            <PageHeader
                title="Mis grupos"
                description="Grupos que has creado y a los que perteneces."
                actions={
                    <Button asChild>
                        <Link href="/groups/new">Crear grupo</Link>
                    </Button>
                }
            />

            {error ? (
                <ErrorState title="No se han podido cargar tus grupos" message={error} />
            ) : allGroups.length === 0 ? (
                <EmptyState
                    title="Todavía no tienes grupos"
                    description="Crea tu primer grupo o únete a uno existente."
                    action={<Button asChild><Link href="/groups/new">Crear grupo</Link></Button>}
                />
            ) : (
                <ul className="grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-5">
                    {allGroups.map((group) => (
                        <li key={groupId(group) ?? group.name}>
                            <article className="card border p-5 hover:shadow-md transition-shadow cursor-pointer group">
                                <h3 className="text-xl font-bold">{group.name}</h3>
                                {group.description && (
                                    <p className="text-sm text-ink-soft mt-2 line-clamp-2">{group.description}</p>
                                )}
                                <Link href={`/groups/${groupId(group)}`} className="mt-4 inline-block text-primary hover:underline">
                                    Ver grupo →
                                </Link>
                            </article>
                        </li>
                    ))}
                </ul>
            )}
        </PageContainer>
    );
}
