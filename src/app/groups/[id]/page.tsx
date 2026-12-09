import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { GroupService } from "@/api/groupApi";
import { MembershipService } from "@/api/membershipApi";
import { ErrorState } from "@/components/common/ErrorState";
import { PageContainer } from "@/components/common/PageContainer";
import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { serverAuthProvider } from "@/lib/authProvider";
import { requireUser } from "@/lib/session";
import { getErrorMessage } from "@/lib/errors";
import type { Group } from "@/types/group";
import { groupId } from "@/types/group";
import type { Membership, MembershipStatus, GroupRole } from "@/types/membership";
import { isActiveMembership } from "@/types/membership";
import { userLabel } from "@/types/user";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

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
        memberships = await new MembershipService(auth).findByGroupId(groupId(group) ?? id);
    } catch {
        memberships = [];
    }

    const activeMembers = memberships.filter((m) => isActiveMembership(m.status));
    const pendingRequests = memberships.filter((m) => m.status === "PENDING");

    const viewerIsOwnerOrAdmin =
        group.ownedBy === user.username ||
        activeMembers.some(
            (m) => (m.role === "OWNER" || m.role === "ADMIN") && m.member === user.username,
        );

    const viewerMembership = memberships.find((m) => m.member === user.username);
    const viewerIsMember = !!viewerMembership && isActiveMembership(viewerMembership.status);
    const viewerHasPending = !!memberships.find((m) => m.member === user.username && m.status === "PENDING");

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
                            <Button asChild variant="outline" data-testid="leave-group">
                                <Link href="#">Abandonar grupo</Link>
                            </Button>
                        )}
                        {!viewerIsMember && !viewerHasPending && (
                            <Button asChild data-testid="join-group">
                                <Link href="#">Unirse al grupo</Link>
                            </Button>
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
                {group.avatarUrl ? (
                    <Avatar className="size-16">
                        <img src={group.avatarUrl} alt={`${group.name} avatar`} />
                    </Avatar>
                ) : (
                    <AvatarFallback className="size-16">
                        {group.name.split(/\s+/).map(w => w[0]).join("").slice(0, 2).toUpperCase()}
                    </AvatarFallback>
                )}
                <div>
                    <h2 className="text-xl font-semibold">{group.name}</h2>
                    <p className="text-sm text-ink-soft">{group.description ?? "Sin descripción."}</p>
                </div>
            </section>

            <section className="mb-10">
                <h2 className="text-2xl font-bold mb-4">Miembros ({activeMembers.length})</h2>
                {activeMembers.length === 0 ? (
                    <p className="text-ink-soft">Este grupo no tiene miembros activos.</p>
                ) : (
                    <ul className="grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-4">
                        {activeMembers.map((membership) => {
                            const memberName = userLabel({
                                username: membership.member ?? "",
                                displayName: undefined,
                            });
                            return (
                                <li key={membership.id ?? memberName} className="card p-4 flex flex-col gap-2">
                                    <h3 className="font-semibold">{memberName}</h3>
                                    <span className="text-xs text-ink-soft">
                                        Rol: {membership.role ?? "MEMBER"}
                                    </span>
                                    {viewerIsOwnerOrAdmin && membership.member !== user.username && (
                                        <Button
                                            key={`remove-${membership.member}`}
                                            data-testid={`remove-member-${membership.member}`}
                                            variant="destructive"
                                            size="sm"
                                            onClick={() => {}}
                                        >
                                            Eliminar miembro
                                        </Button>
                                    )}
                                </li>
                            );
                        })}
                    </ul>
                )}
            </section>

            {pendingRequests.length > 0 && viewerIsOwnerOrAdmin && (
                <section className="mb-10">
                    <h2 className="text-2xl font-bold mb-4">Solicitudes pendientes ({pendingRequests.length})</h2>
                    <ul className="grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-4">
                        {pendingRequests.map((membership) => {
                            const memberName = userLabel({
                                username: membership.member ?? "",
                                displayName: undefined,
                            });
                            return (
                                <li key={membership.id ?? memberName} className="card p-4 flex flex-col gap-2">
                                    <h3 className="font-semibold">{memberName}</h3>
                                    <span className="text-xs text-ink-soft">Pendiente de aprobación</span>
                                    <div className="flex gap-2">
                                        <Button
                                            data-testid={`approve-membership-${membership.member}`}
                                            size="sm"
                                            onClick={() => {}}
                                        >
                                            Aprobar
                                        </Button>
                                        <Button
                                            data-testid={`reject-membership-${membership.member}`}
                                            variant="destructive"
                                            size="sm"
                                            onClick={() => {}}
                                        >
                                            Rechazar
                                        </Button>
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                </section>
            )}

            {!viewerIsMember && !viewerHasPending && viewerIsOwnerOrAdmin === false && pendingRequests.length === 0 && (
                <p className="text-ink-soft">No eres miembro de este grupo.</p>
            )}

            <div className="mt-10 flex flex-wrap gap-3">
                {viewerIsOwnerOrAdmin && (
                    <Link href={`/groups/${id}/edit`}>
                        <Button data-testid="edit-group">Editar grupo</Button>
                    </Link>
                )}
                {viewerIsOwnerOrAdmin && (
                    <Button data-testid="delete-group" variant="destructive">
                        Eliminar grupo
                    </Button>
                )}
            </div>
        </PageContainer>
    );
}
