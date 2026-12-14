"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { MembershipService } from "@/api/membershipApi";
import { clientAuthProvider } from "@/lib/authProvider";
import { getErrorMessage } from "@/lib/errors";
import { memberMatchesUsername } from "@/types/membership";
import type { Membership } from "@/types/membership";

interface LeaveGroupButtonProps {
    groupId: string | number;
    viewerUsername: string;
}

/** Client component that lets the viewer leave a group (DELETE their own membership). */
export function LeaveGroupButton({ groupId, viewerUsername }: LeaveGroupButtonProps) {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const groupUri = String(groupId).startsWith("/groups/") ? String(groupId) : `/groups/${groupId}`;

    async function handleLeave() {
        setError(null);
        setBusy(true);
        try {
            const service = new MembershipService(clientAuthProvider());
            // Fetch memberships for this group. If the dedicated search endpoint fails,
            // fall back to loading all memberships and filtering by group client-side.
            let memberships: Membership[] = [];
            try {
                memberships = await service.findByGroupId(groupId);
            } catch {
                const all = await service.getAllMemberships();
                memberships = all.filter((m) => String(m.group ?? "") === groupUri || String(m.group ?? "") === String(groupId));
            }
            const active = memberships.find(
                (m) => m.status === "ACTIVE" && memberMatchesUsername(m.member, viewerUsername),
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
