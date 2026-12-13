"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { MembershipService } from "@/api/membershipApi";
import { clientAuthProvider } from "@/lib/authProvider";
import { getErrorMessage } from "@/lib/errors";
import { memberUsername } from "@/types/membership";

interface LeaveGroupButtonProps {
    groupId: string | number;
    viewerUsername: string;
}

/** Client component that lets the viewer leave a group (DELETE their own membership). */
export function LeaveGroupButton({ groupId, viewerUsername }: LeaveGroupButtonProps) {
    const router = useRouter();
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);

    async function handleLeave() {
        setError(null);
        setBusy(true);
        try {
            const service = new MembershipService(clientAuthProvider());
            // The backend does NOT expose memberships/search/findByGroupAndMember,
            // so fetch all memberships for the group and filter client-side.
            const memberships = await service.findByGroupId(groupId);
            const active = memberships.find(
                (m) => m.status === "ACTIVE" && memberUsername(m.member) === viewerUsername,
            );
            if (!active?.id) throw new Error("No se encontró tu membresía en el grupo.");
            await service.deleteMembership(active.id);
        } catch (err) {
            setError(getErrorMessage(err));
        } finally {
            setBusy(false);
        }
    }

    if (error) {
        return (
            <div className="rounded-lg border border-destructive bg-destructive-soft p-3 text-sm text-destructive-soft-foreground" role="alert">
                {error}
            </div>
        );
    }

    return (
        <Button disabled={busy} data-testid="leave-group" onClick={handleLeave}>
            {busy ? "Saliendo…" : "Abandonar grupo"}
        </Button>
    );
}
