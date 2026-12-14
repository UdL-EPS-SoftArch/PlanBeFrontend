"use client";

import { useState } from "react";
import { MembershipService } from "@/api/membershipApi";
import { clientAuthProvider } from "@/lib/authProvider";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { useRouter } from "next/navigation";
import { getErrorMessage } from "@/lib/errors";
import type { Membership, MembershipStatus, GroupRole } from "@/types/membership";
import { isActiveMembership, managesGroup, memberMatchesUsername, memberUsername } from "@/types/membership";
import { userInitials } from "@/types/user";

interface MemberListProps {
    groupId: string | number;
    memberships: Membership[];
    viewerUsername: string;
    viewerIsOwner: boolean;
}

const ROLE_OPTIONS: { value: GroupRole; label: string }[] = [
    { value: "OWNER", label: "Owner" },
    { value: "ADMIN", label: "Admin" },
    { value: "MEMBER", label: "Member" },
];

const ROLE_VARIANTS: Record<GroupRole, "default" | "success" | "warning" | "muted"> = {
    OWNER: "warning",
    ADMIN: "success",
    MEMBER: "muted",
    // fallback handled below
};

const STATUS_VARIANTS: Record<MembershipStatus, "default" | "success" | "warning" | "muted"> = {
    ACTIVE: "success",
    PENDING: "warning",
};

function getRoleVariant(role: GroupRole | undefined): "default" | "success" | "warning" | "muted" {
    return ROLE_VARIANTS[role ?? "MEMBER"] ?? "muted";
}

function getStatusVariant(status: MembershipStatus | undefined): "default" | "success" | "warning" | "muted" {
    return STATUS_VARIANTS[status ?? "PENDING"] ?? "muted";
}

function getRoleHierarchy(role: GroupRole): number {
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

export function MemberList({ groupId, memberships, viewerUsername, viewerIsOwner }: MemberListProps) {
    const router = useRouter();
    const [error, setError] = useState<string | null>(null);
    const [busyMembershipId, setBusyMembershipId] = useState<string | number | null>(null);
    const [membershipsLocal, setMembershipsLocal] = useState<Membership[]>(memberships);

    const activeMembers = membershipsLocal.filter((m) => isActiveMembership(m.status));
    const pendingRequests = membershipsLocal.filter((m) => m.status === "PENDING");

    const viewerMembership = memberships.find(
        (m) => memberMatchesUsername(m.member, viewerUsername) && isActiveMembership(m.status),
    );
    const viewerIsAdmin = viewerMembership?.role === "ADMIN";

    const canManage = viewerIsOwner || viewerIsAdmin;

    async function updateMemberRole(membershipId: string | number, newRole: GroupRole) {
        setError(null);
        setBusyMembershipId(membershipId);
        try {
            const service = new MembershipService(clientAuthProvider());
            await service.updateMembership(membershipId, { role: newRole });
            // Update local state immediately so the UI reflects the change before router.refresh() lands.
            setMembershipsLocal((prev) => prev.map((m) =>
                m.id === membershipId ? { ...m, role: newRole } : m
            ));
            await router.refresh();
        } catch (err) {
            setError(getErrorMessage(err));
        } finally {
            setBusyMembershipId(null);
        }
    }

    async function removeMember(membershipId: string | number) {
        setError(null);
        setBusyMembershipId(membershipId);
        try {
            const service = new MembershipService(clientAuthProvider());
            await service.deleteMembership(membershipId);
            // Remove from local state immediately so the UI updates before router.refresh() lands.
            setMembershipsLocal((prev) => prev.filter((m) => m.id !== membershipId));
            await router.refresh();
        } catch (err) {
            setError(getErrorMessage(err));
        } finally {
            setBusyMembershipId(null);
        }
    }

    async function approveMembership(membershipId: string | number) {
        setError(null);
        setBusyMembershipId(membershipId);
        try {
            const service = new MembershipService(clientAuthProvider());
            await service.updateMembership(membershipId, { status: "ACTIVE" });
            // Update local state immediately so pending → active is reflected before router.refresh().
            setMembershipsLocal((prev) => prev.map((m) =>
                m.id === membershipId ? { ...m, status: "ACTIVE" } : m
            ));
            await router.refresh();
        } catch (err) {
            setError(getErrorMessage(err));
        } finally {
            setBusyMembershipId(null);
        }
    }

    async function rejectMembership(membershipId: string | number) {
        setError(null);
        setBusyMembershipId(membershipId);
        try {
            const service = new MembershipService(clientAuthProvider());
            await service.deleteMembership(membershipId);
            // Remove from local state immediately so the request disappears before router.refresh().
            setMembershipsLocal((prev) => prev.filter((m) => m.id !== membershipId));
            await router.refresh();
        } catch (err) {
            setError(getErrorMessage(err));
        } finally {
            setBusyMembershipId(null);
        }
    }

    function renderMember(membership: Membership, isPending: boolean) {
        // member may be a bare username, /users/{username}, or an unresolved /memberships/{id}/member link.
        // memberMatchesUsername handles all cases for matching; for display we fall back to the raw
        // member value if the username cannot be resolved.
        const resolvedName = memberUsername(membership.member) ?? "";
        const memberName = (resolvedName || membership.member) ?? "Usuario desconocido";
        const isViewer = resolvedName ? resolvedName === viewerUsername : memberMatchesUsername(membership.member, viewerUsername);
        const currentRole = membership.role ?? "MEMBER";
        const canChangeRole = canManage;

        // Owner cannot demote themselves
        const isOwnerSelf = isViewer && viewerIsOwner;

        return (
            <li key={membership.id ?? memberName} className="card p-4 flex flex-col gap-2">
                <div className="flex items-center gap-3">
                    <Avatar className="size-10">
                        <AvatarFallback className="size-10">
                            {userInitials({ username: memberName, displayName: memberName })}
                        </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                        <h3 className="font-semibold truncate">{memberName}</h3>
                        <div className="flex items-center gap-2 flex-wrap">
                            <Badge variant={getRoleVariant(currentRole)} data-testid={`member-role-${memberName}`}>
                                {currentRole}
                            </Badge>
                            <Badge variant={getStatusVariant(membership.status)} data-testid={`member-status-${memberName}`}>
                                {membership.status}
                            </Badge>
                        </div>
                    </div>
                </div>

                {canChangeRole && (
                    <div className="flex items-center gap-2">
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    disabled={busyMembershipId === membership.id}
                                    data-testid={`change-role-${memberName}`}
                                >
                                    Cambiar rol
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="min-w-[150px]">
                                {ROLE_OPTIONS.map((option) => (
                                    <DropdownMenuItem
                                        key={option.value}
                                        onSelect={() => {
                                            if (isOwnerSelf && option.value !== "OWNER") {
                                                setError("El owner no puede quitarse su propio rol. Transfiere la propiedad primero.");
                                                return;
                                            }
                                            // Prevent demoting someone above your role
                                            if (viewerMembership && getRoleHierarchy(option.value) > getRoleHierarchy(viewerMembership.role ?? "MEMBER")) {
                                                setError("No puedes asignar un rol superior al tuyo.");
                                                return;
                                            }
                                            updateMemberRole(membership.id!, option.value);
                                        }}
                                        disabled={busyMembershipId === membership.id || option.value === currentRole}
                                    >
                                        {option.label}
                                    </DropdownMenuItem>
                                ))}
                            </DropdownMenuContent>
                        </DropdownMenu>
                        {!isViewer && (
                            <ConfirmDialog
                                trigger={
                                    <Button
                                        variant="destructive"
                                        size="sm"
                                        disabled={busyMembershipId === membership.id}
                                        data-testid={`remove-member-${memberName}`}
                                    >
                                        Expulsar
                                    </Button>
                                }
                                title="Expulsar miembro"
                                description="¿Estás seguro de que quieres expulsar a este miembro? Esta acción no se puede deshacer."
                                onConfirm={() => removeMember(membership.id!)}
                            />
                        )}
                    </div>
                )}

                {isPending && canManage && (
                    <div className="flex gap-2">
                        <Button
                            size="sm"
                            onClick={() => approveMembership(membership.id!)}
                            disabled={busyMembershipId === membership.id}
                            data-testid={`approve-membership-${memberName}`}
                        >
                            Aprobar
                        </Button>
                        <Button
                            variant="destructive"
                            size="sm"
                            onClick={() => rejectMembership(membership.id!)}
                            disabled={busyMembershipId === membership.id}
                            data-testid={`reject-membership-${memberName}`}
                        >
                            Rechazar
                        </Button>
                    </div>
                )}
            </li>
        );
    }

    return (
        <div className="space-y-6">
            {error && (
                <div className="mb-4 rounded-lg border border-destructive bg-destructive-soft p-4 text-destructive-soft-foreground" role="alert">
                    {error}
                </div>
            )}

            <section className="mb-8">
                <h2 className="text-2xl font-bold mb-4">Miembros activos ({activeMembers.length})</h2>
                {activeMembers.length === 0 ? (
                    <p className="text-ink-soft">Este grupo no tiene miembros activos.</p>
                ) : (
                    <ul className="grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-4">
                        {activeMembers.map((membership) => renderMember(membership, false))}
                    </ul>
                )}
            </section>

            {pendingRequests.length > 0 && canManage && (
                <section className="mb-8">
                    <h2 className="text-2xl font-bold mb-4">Solicitudes pendientes ({pendingRequests.length})</h2>
                    <ul className="grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-4">
                        {pendingRequests.map((membership) => renderMember(membership, true))}
                    </ul>
                </section>
            )}

            {pendingRequests.length > 0 && !canManage && (
                <p className="text-ink-soft">Hay {pendingRequests.length} solicitud{pendingRequests.length > 1 ? "es" : ""} pendiente{pendingRequests.length > 1 ? "s" : ""} de aprobación.</p>
            )}
        </div>
    );
}