"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { MembershipService } from "@/api/membershipApi";
import { clientAuthProvider } from "@/lib/authProvider";
import { getErrorMessage } from "@/lib/errors";

interface JoinGroupButtonProps {
    groupId: string | number;
    viewerUsername: string;
}

/** Client component that lets the viewer request to join a group (POST /memberships with status PENDING). */
export function JoinGroupButton({ groupId, viewerUsername }: JoinGroupButtonProps) {
    const router = useRouter();
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);

    async function handleJoin() {
        setError(null);
        setBusy(true);
        try {
            const service = new MembershipService(clientAuthProvider());
            await service.createMembership({
                group: `/groups/${groupId}`,
                member: `/users/${viewerUsername}`,
                status: "PENDING",
                role: "MEMBER",
            });
            await router.refresh();
        } catch (err) {
            const status = err instanceof Error && "status" in err ? (err as { status?: number }).status : undefined;
            const msg = getErrorMessage(err);
            // 409 = duplicate request / already a member: treat as already joined.
            if (status === 409 || /ya existe|already|duplicate/i.test(msg)) {
                await router.refresh();
                return;
            }
            setError(msg);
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
        <Button disabled={busy} data-testid="join-group" onClick={handleJoin}>
            Unirse al grupo
        </Button>
    );
}
