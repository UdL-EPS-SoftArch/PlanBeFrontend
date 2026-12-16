"use client";

import { useState } from "react";
import { MembershipService } from "@/api/membershipApi";
import { clientAuthProvider } from "@/lib/authProvider";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { useRouter } from "next/navigation";
import { getErrorMessage } from "@/lib/errors";
import type { Membership, GroupRole } from "@/types/membership";
import { getRoleHierarchy } from "@/types/membership";

interface MemberActionsProps {
    membership: Membership;
    viewerUsername: string;
    viewerIsOwner: boolean;
    viewerRole: GroupRole | undefined;
    groupId: string | number;
    onUpdate: () => void;
}

const ROLE_OPTIONS: { value: GroupRole; label: string }[] = [
    { value: "OWNER", label: "Owner" },
    { value: "ADMIN", label: "Admin" },
    { value: "MEMBER", label: "Member" },
];

export function MemberActions({
    membership,
    viewerUsername,
    viewerIsOwner,
    viewerRole,
    groupId,
    onUpdate,
}: MemberActionsProps) {
    const router = useRouter();
    const memberName = membership.member ?? "Usuario desconocido";
    const isViewer = memberName === viewerUsername;
    const currentRole = membership.role ?? "MEMBER";
    const canManage = viewerIsOwner || viewerRole === "ADMIN";

    // Owner cannot demote themselves
    const isOwnerSelf = isViewer && viewerIsOwner;

    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);

    async function updateRole(newRole: GroupRole) {
        setError(null);
        setBusy(true);
        try {
            const service = new MembershipService(clientAuthProvider());
            await service.updateMembership(membership.id!, { role: newRole });
            onUpdate();
        } catch (err) {
            setError(getErrorMessage(err));
        } finally {
            setBusy(false);
        }
    }

    async function removeMember() {
        setError(null);
        setBusy(true);
        try {
            const service = new MembershipService(clientAuthProvider());
            await service.deleteMembership(membership.id!);
            onUpdate();
        } catch (err) {
            setError(getErrorMessage(err));
        } finally {
            setBusy(false);
        }
    }

    if (!canManage || isViewer) {
        return null;
    }

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" disabled={busy}>
                    Acciones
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
                            if (viewerRole && getRoleHierarchy(option.value) > getRoleHierarchy(viewerRole)) {
                                setError("No puedes asignar un rol superior al tuyo.");
                                return;
                            }
                            updateRole(option.value);
                        }}
                        disabled={busy || option.value === currentRole || (isOwnerSelf && option.value !== "OWNER")}
                    >
                        {option.label}
                    </DropdownMenuItem>
                ))}
                <ConfirmDialog
                    trigger={
                        <DropdownMenuItem
                            onSelect={removeMember}
                            disabled={busy}
                            className="text-destructive focus:text-destructive"
                        >
                            Expulsar
                        </DropdownMenuItem>
                    }
                    title="Expulsar miembro"
                    description={`¿Estás seguro de que quieres expulsar a ${memberName}? Esta acción no se puede deshacer.`}
                    onConfirm={removeMember}
                />
            </DropdownMenuContent>
        </DropdownMenu>
    );
}