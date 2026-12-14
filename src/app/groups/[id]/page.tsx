import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GroupService } from "@/api/groupApi";
import { MembershipService } from "@/api/membershipApi";
import { MeetupService } from "@/api/meetupApi";
import { ErrorState } from "@/components/common/ErrorState";
import { PageContainer } from "@/components/common/PageContainer";
import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { serverAuthProvider } from "@/lib/serverAuthProvider";
import { requireUser } from "@/lib/session";
import { getErrorMessage } from "@/lib/errors";
import type { Group } from "@/types/group";
import { groupId } from "@/types/group";
import type { Meetup } from "@/types/meetup";
import type { Membership, MembershipStatus, GroupRole } from "@/types/membership";
import { isActiveMembership, memberMatchesUsername, memberUsername } from "@/types/membership";
import { userLabel } from "@/types/user";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Users } from "lucide-react";
import { GroupActions } from "@/components/groups/GroupActions";
import { MemberList } from "@/components/groups/MemberList";
import { JoinGroupButton } from "@/components/groups/JoinGroupButton";
import { LeaveGroupButton } from "@/components/groups/LeaveGroupButton";
import { MeetupCard } from "@/components/meetups/MeetupCard";
import { EmptyState } from "@/components/common/EmptyState";

export const metadata: Metadata = { title: "Detalle del grupo" };

export default async function GroupDetailPage({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;
    const user = await requireUser(`/groups/${id}`);
    const auth = serverAuthProvider;

    let group: Group | null = null;
    let memberships: Membership[] = [];
    let groupMeetups: Meetup[] = [];
    let error: string | null = null;

    try {
        group = await new GroupService(auth).getGroupById(id);
    } catch (err) {
        const status = err instanceof Error && "status" in err ? (err as { status?: number }).status : undefined;
        if (status === 404) notFound();
        error = err instanceof Error ? err.message : "No se ha podido cargar el grupo.";
    }

    if (!group) {
        return (
            <PageContainer width="narrow" className="py-20">
                <ErrorState title="Grupo no encontrado" message={error ?? "El grupo no existe."} />
            </PageContainer>
        );
    }

    try {
        const gid = groupId(group) ?? id;
        memberships = await new MembershipService(auth).findByGroupId(gid);
    } catch {
        memberships = [];
    }

    try {
        const gid = groupId(group) ?? id;
        groupMeetups = await new MeetupService(auth).findByGroupId(gid);
    } catch {
        groupMeetups = [];
    }

    const activeMembers = memberships.filter((m) => isActiveMembership(m.status));
    const pendingRequests = memberships.filter((m) => m.status === "PENDING");

    const ownedByUsername = (group.ownedBy ?? "").replace(/^\/users\//, "");
    const viewerIsOwnerOrAdmin =
        ownedByUsername === user.username ||
        activeMembers.some(
            (m) => (m.role === "OWNER" || m.role === "ADMIN") && memberUsername(m.member) === user.username,
        );

    const viewerMembership = memberships.find((m) => memberMatchesUsername(m.member, user.username));
    const viewerIsMember = !!viewerMembership && isActiveMembership(viewerMembership.status);
    const viewerHasPending = !!memberships.find((m) => memberMatchesUsername(m.member, user.username) && m.status === "PENDING");

    const visibilityLabels: Record<string, string> = {
        PUBLIC: "Pública",
        PRIVATE: "Privada",
        GROUP: "Solo grupo",
    };

    const visibilityVariants: Record<string, "default" | "outline" | "secondary" | "ghost"> = {
        PUBLIC: "default",
        PRIVATE: "outline",
        GROUP: "secondary",
    };

    return (
        <PageContainer>
            <PageHeader
                title={group.name}
                description={group.description}
                actions={
                    <div className="flex gap-2">
                        {viewerIsMember && (
                            <LeaveGroupButton groupId={id} viewerUsername={user.username} />
                        )}
                        {viewerHasPending && (
                            <Badge variant="warning" data-testid="membership-pending">Solicitud pendiente</Badge>
                        )}
                        {!viewerIsMember && !viewerHasPending && (
                            <JoinGroupButton groupId={id} viewerUsername={user.username} />
                        )}
                        <Badge
                            variant={visibilityVariants[group.visibility ?? "PUBLIC"]}
                            data-testid="group-visibility"
                        >
                            {visibilityLabels[group.visibility ?? "PUBLIC"]}
                        </Badge>
                    </div>
                }
            />

            {error && <ErrorState title="Error" message={error} />}

            <section className="mb-8 flex items-center gap-4">
                <Avatar className="size-16" data-testid="group-avatar">
                    {group.avatarUrl ? (
                        <img src={group.avatarUrl} alt={`${group.name} avatar`} />
                    ) : (
                        <AvatarFallback className="size-16">
                            {group.name.split(/\s+/).map(w => w[0]).join("").slice(0, 2).toUpperCase()}
                        </AvatarFallback>
                    )}
                </Avatar>
                <div>
                    <h2 className="text-xl font-semibold">{group.name}</h2>
                </div>
            </section>

            <MemberList
                groupId={id}
                memberships={memberships}
                viewerUsername={user.username}
                viewerIsOwner={viewerIsOwnerOrAdmin}
            />

            <div className="mt-10 flex flex-wrap gap-3">
                {viewerIsOwnerOrAdmin && (
                    <GroupActions groupId={id} />
                )}
            </div>

            <section className="mt-12">
                <h2 className="text-2xl font-bold mb-4">Quedadas del grupo</h2>
                {groupMeetups.length === 0 ? (
                    <EmptyState
                        title="No hay quedadas en este grupo"
                        description="Sé el primero en crear una quedada del grupo."
                        icon={<Users className="size-8" />}
                    />
                ) : (
                    <ul className="grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-4">
                        {groupMeetups.map((meetup) => (
                            <li key={meetup.id}>
                                <MeetupCard meetup={meetup} />
                            </li>
                        ))}
                    </ul>
                )}
            </section>
        </PageContainer>
    );
}
